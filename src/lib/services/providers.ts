import type { PhotoshootBriefInput } from '../schemas'

export type ProviderCapability = 'fashion-editorial' | 'catalog' | 'garment-preservation' | 'inpainting'

export type GenerationRequest = {
  workspaceId: string
  projectId: string
  sourceAssetId: string
  brief: PhotoshootBriefInput
  requestedQuality: 'draft' | 'standard' | 'high'
}

export type GenerationResult = {
  providerJobId: string
  status: 'queued' | 'processing' | 'succeeded' | 'failed'
  outputAssetIds?: string[]
}

/** Provider adapter contract. Implementations belong on the server, never in browser code. */
export interface GenerationProvider {
  id: string
  label: string
  capabilities: ProviderCapability[]
  isAvailable(): Promise<boolean>
  estimateCredits(request: GenerationRequest): Promise<number>
  submit(request: GenerationRequest): Promise<GenerationResult>
  getStatus(providerJobId: string): Promise<GenerationResult>
}

export type ProviderSelection = {
  mode: 'automatic' | 'manual'
  preferredProviderId?: string
  requiredCapabilities: ProviderCapability[]
  requestedQuality: 'draft' | 'standard' | 'high'
}

/**
 * Selection policy placeholder. The production implementation must evaluate capability,
 * garment fidelity, consistency, latency, cost and provider health from server-side data.
 */
export async function selectGenerationProvider(
  providers: GenerationProvider[],
  selection: ProviderSelection,
): Promise<GenerationProvider | null> {
  const eligible = providers.filter((provider) =>
    selection.requiredCapabilities.every((capability) => provider.capabilities.includes(capability)),
  )
  if (selection.mode === 'manual' && selection.preferredProviderId) {
    const preferred = eligible.find((provider) => provider.id === selection.preferredProviderId)
    return preferred && (await preferred.isAvailable()) ? preferred : null
  }
  for (const provider of eligible) {
    if (await provider.isAvailable()) return provider
  }
  return null
}
