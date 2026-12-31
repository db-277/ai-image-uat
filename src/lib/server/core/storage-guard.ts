import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  matchesImageSignature,
} from './security';
import { getSupabaseServerConfig } from './supabase-admin';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

export type StoragePathCheckResult =
  | { ok: true; normalizedPath: string }
  | { ok: false; status: 400 | 403; code: 'INVALID_REQUEST' | 'FORBIDDEN'; error: string };

/**
 * Validates that a client-supplied storage path is canonical, free of traversal/encoding
 * tricks, and strictly scoped to the JWT-verified owner UUID.
 */
export function validateCanonicalStoragePath(
  rawPath: string,
  expectedUserId: string
): StoragePathCheckResult {
  const path = rawPath.trim();
  if (!path) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST', error: 'Empty storage path.' };
  }
  // Reject encoded traversal, backslashes, query strings, fragments, and leading slashes.
  if (
    path.includes('%') ||
    path.includes('\\') ||
    path.includes('?') ||
    path.includes('#') ||
    path.includes('..') ||
    path.startsWith('/') ||
    path.endsWith('/') ||
    path.includes('//')
  ) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_REQUEST',
      error: 'Invalid or non-canonical storage path.',
    };
  }

  const segments = path.split('/');
  if (segments.length !== 2) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_REQUEST',
      error: 'Storage path must contain exactly <owner_uuid>/<filename>.',
    };
  }

  const [ownerPrefix, filename] = segments;
  if (!UUID_RE.test(ownerPrefix)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_REQUEST',
      error: 'Storage path owner prefix must be a valid canonical UUID.',
    };
  }

  if (ownerPrefix.toLowerCase() !== expectedUserId.toLowerCase()) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      error: 'Forbidden: storage object belongs to another account.',
    };
  }

  if (!SAFE_FILENAME_RE.test(filename) || filename.startsWith('.')) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_REQUEST',
      error: 'Storage filename contains invalid characters.',
    };
  }

  return { ok: true, normalizedPath: `${ownerPrefix.toLowerCase()}/${filename}` };
}

export type VerifiedStorageObjectResult =
  | {
      ok: true;
      objectPath: string;
      mimeType: string;
      byteLength: number;
      bytes: Uint8Array;
    }
  | {
      ok: false;
      status: 400 | 403 | 503;
      code:
        | 'INVALID_REQUEST'
        | 'FORBIDDEN'
        | 'IMAGE_NOT_FOUND'
        | 'UNSUPPORTED_IMAGE_TYPE'
        | 'IMAGE_TOO_LARGE'
        | 'INVALID_IMAGE_BYTES';
      error: string;
    };

/**
 * Verifies a private `garments` storage object end-to-end:
 * 1. Canonical path + traversal protection + JWT owner UUID match (403 on cross-user).
 * 2. Object exists in expected private bucket via service_role.
 * 3. Allowed MIME type (JPEG/PNG/WebP).
 * 4. Byte size > 0 and <= 20 MB.
 * 5. Actual file magic-byte signature matches declared MIME type (reuses security.ts).
 */
export async function verifyOwnedStorageObject(params: {
  bucket: 'garments';
  objectPath: string;
  userId: string;
  fetchImpl?: typeof fetch;
}): Promise<VerifiedStorageObjectResult> {
  const pathCheck = validateCanonicalStoragePath(params.objectPath, params.userId);
  if (!pathCheck.ok) {
    return pathCheck;
  }

  const cfg = getSupabaseServerConfig();
  if (!cfg?.isServiceRole) {
    return {
      ok: false,
      status: 503,
      code: 'IMAGE_NOT_FOUND',
      error: 'Storage verification service is unavailable.',
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  const url = `${cfg.url}/storage/v1/object/${params.bucket}/${pathCheck.normalizedPath}`;
  let resp: Response;
  try {
    resp = await fetcher(url, {
      method: 'GET',
      signal: AbortSignal.timeout(10_000),
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
    });
  } catch {
    return {
      ok: false,
      status: 503,
      code: 'IMAGE_NOT_FOUND',
      error: 'Unable to retrieve storage object for verification.',
    };
  }

  if (resp.status === 404 || !resp.ok) {
    return {
      ok: false,
      status: 400,
      code: 'IMAGE_NOT_FOUND',
      error: 'Referenced image does not exist in private storage.',
    };
  }

  const declaredMime = (resp.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(declaredMime)) {
    return {
      ok: false,
      status: 400,
      code: 'UNSUPPORTED_IMAGE_TYPE',
      error: `Unsupported image MIME type: ${declaredMime || 'unknown'}.`,
    };
  }

  const arrayBuffer = await resp.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.byteLength <= 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_IMAGE_BYTES',
      error: 'Uploaded image file is empty.',
    };
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      status: 400,
      code: 'IMAGE_TOO_LARGE',
      error: 'Uploaded image exceeds the 20 MB maximum size limit.',
    };
  }

  if (!matchesImageSignature(bytes, declaredMime)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_IMAGE_BYTES',
      error: `Image file content does not match declared MIME type (${declaredMime}).`,
    };
  }

  return {
    ok: true,
    objectPath: pathCheck.normalizedPath,
    mimeType: declaredMime,
    byteLength: bytes.byteLength,
    bytes,
  };
}
