import { z } from "zod";

const targetDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .optional()
  .nullable();

export const joinQueueBodySchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
  targetDate: targetDateSchema,
});

export type JoinQueueBody = z.infer<typeof joinQueueBodySchema>;

export function parseJoinQueueBody(data: unknown) {
  const parsed = joinQueueBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}