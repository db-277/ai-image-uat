import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { verifyTurnstileToken } from './core/turnstile';

const verifySchema = z.object({
  token: z.string().optional(),
});

export const verifyTurnstileServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => verifySchema.parse(data))
  .handler(async ({ data }) => {
    const result = await verifyTurnstileToken(data.token);
    return result;
  });
