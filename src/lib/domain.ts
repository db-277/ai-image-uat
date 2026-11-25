export type WorkspaceRole = 'owner' | 'admin' | 'creative_lead' | 'editor' | 'viewer'
export type JobState = 'draft' | 'queued' | 'processing' | 'review' | 'approved' | 'failed' | 'cancelled'

export type Workspace = { id: string; name: string; slug: string }
export type Project = { id: string; workspaceId: string; name: string; status: 'active' | 'archived' }
export type Product = { id: string; projectId: string; sku: string; title: string; category: string }
export type Asset = { id: string; workspaceId: string; projectId: string; storagePath: string; mimeType: string; width?: number; height?: number }
export type GenerationJob = { id: string; workspaceId: string; projectId: string; state: JobState; providerId?: string; createdAt: string }
