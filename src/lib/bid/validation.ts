import { z } from "zod";

export const placeBidBodySchema = z.object({
  auctionId: z.string().min(1),
  amountCents: z.number().int(),
});

export type PlaceBidBody = z.infer<typeof placeBidBodySchema>;

export function parsePlaceBidBody(
  json: unknown,
):
  | { ok: true; value: PlaceBidBody }
  | { ok: false; error: Record<string, string> } {
  const parsed = placeBidBodySchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: flattenZod(parsed.error) };
  }
  if (parsed.data.amountCents < 1) {
    return { ok: false, error: { amountCents: "Amount must be at least 1 cent" } };
  }
  return { ok: true, value: parsed.data };
}

function flattenZod(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}