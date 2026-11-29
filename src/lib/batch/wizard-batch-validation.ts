import { BatchMode } from "@prisma/client";
import { z } from "zod";

const wizardBatchBodySchema = z.object({
  productId: z.string().trim().min(1),
  pickupLocationId: z.string().trim().min(1),
  mode: z.nativeEnum(BatchMode),
  productionQuantity: z.number().int().positive().optional().nullable(),
  pickupDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD for pickup date"),
  closePattern: z.enum(["24h_before", "12h_before"]),
});

export type WizardBatchBody = z.infer<typeof wizardBatchBodySchema>;

export function parseWizardBatchBody(data: unknown) {
  const parsed = wizardBatchBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  if (parsed.data.mode === "batch") {
    if (
      parsed.data.productionQuantity == null ||
      parsed.data.productionQuantity < 1
    ) {
      return {
        ok: false as const,
        error: {
          fieldErrors: {
            productionQuantity: ["Quantity is required for batch mode"],
          },
        },
      };
    }
  }
  return { ok: true as const, value: parsed.data };
}