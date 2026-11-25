import { z } from 'zod'

export const photoshootBriefSchema = z.object({
  category: z.string().min(1),
  model: z.string().min(1),
  pose: z.string().min(1),
  environment: z.string().min(1),
  format: z.enum(['4:5', '3:4', '1:1', '9:16', '16:9']),
  brief: z.string().min(12).max(1200),
})

export type PhotoshootBriefInput = z.infer<typeof photoshootBriefSchema>

export const campaignSchema = z.object({
  name: z.string().min(3, 'Use at least 3 characters').max(80),
  collection: z.string().min(2, 'Add a collection or project name'),
  dueDate: z.string().min(1, 'Choose a target date'),
})
export type CampaignInput = z.infer<typeof campaignSchema>
