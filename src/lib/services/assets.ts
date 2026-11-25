export type AssetUploadIntent = {
  workspaceId: string
  projectId: string
  fileName: string
  contentType: string
  sizeBytes: number
}

export type SignedAssetUpload = {
  assetId: string
  uploadUrl: string
  expiresAt: string
}

/** Implement with authenticated server functions and Supabase Storage signed upload URLs. */
export interface AssetStorageService {
  createUploadIntent(input: AssetUploadIntent): Promise<SignedAssetUpload>
  finalizeUpload(assetId: string): Promise<void>
  createPreviewUrl(assetId: string): Promise<string>
}
