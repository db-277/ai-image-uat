import { maskEmail } from './trace';

export interface AdminActor {
  id: string;
  email: string;
  mfaVerified: boolean;
}

export class AdminAuthorizationError extends Error {
  readonly code = 'ADMIN_AUTH_REQUIRED';
  readonly status = 403;
  readonly traceId?: string;

  constructor(message: string, traceId?: string) {
    super(message);
    this.name = 'AdminAuthorizationError';
    this.traceId = traceId;
  }
}

export function assertAdminAccess(actor: AdminActor, traceId?: string): void {
  if (!actor.mfaVerified) {
    throw new AdminAuthorizationError('MFA verification is required for admin actions.', traceId);
  }
}

export function readPiiField(
  actor: AdminActor,
  rawEmail: string,
  reason?: string,
  traceId?: string
): { value: string; unmasked: boolean } {
  if (!reason || reason.trim().length < 10) {
    return { value: maskEmail(rawEmail), unmasked: false };
  }
  assertAdminAccess(actor, traceId);
  return { value: rawEmail, unmasked: true };
}
