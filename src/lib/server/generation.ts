import { createServerFn } from '@tanstack/react-start'
import { photoshootBriefSchema } from '../schemas'

// Server boundary: connect the authenticated image-generation orchestrator here.
export const prepareGenerationBrief = createServerFn({ method: 'POST' })
  .validator((data: unknown) => photoshootBriefSchema.parse(data))
  .handler(async ({ data }) => ({
    accepted: false as const,
    reason: 'GENERATION_BACKEND_NOT_CONFIGURED',
    brief: data,
  }))
