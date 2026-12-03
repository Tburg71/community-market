import { BatchMode } from "@prisma/client";
import { z } from "zod";

import { CLOSE_TIME_PATTERNS } from "./types";

const pickupWindowOverrideSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("arrange_directly") }),
  z.object({
    type: z.literal("window"),
    start_ts: z.string().datetime(),
    end_ts: z.string().datetime(),
  }),
]);

const batchCreateBodySchema = z.object({
  productId: z.string().trim().min(1),
  pickupLocationId: z.string().trim().min(1),
  mode: z.nativeEnum(BatchMode),
  productionQuantity: z.number().int().positive().optional().nullable(),
  pickupDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD for pickup date"),
  closePattern: z.enum(CLOSE_TIME_PATTERNS),
  closeAt: z.string().datetime().optional().nullable(),
  pickupWindowOverride: pickupWindowOverrideSchema.optional().nullable(),
  openAt: z.string().datetime().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export type BatchCreateBody = z.infer<typeof batchCreateBodySchema>;

const batchPatchBodySchema = z
  .object({
    mode: z.nativeEnum(BatchMode).optional(),
    productionQuantity: z.number().int().positive().optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
    paused: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export type BatchPatchBody = z.infer<typeof batchPatchBodySchema>;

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

function validateModeQuantity(
  mode: BatchMode,
  productionQuantity: number | null | undefined,
): { ok: true } | { ok: false; fieldErrors: Record<string, string[]> } {
  if (mode === "batch") {
    if (productionQuantity == null || productionQuantity < 1) {
      return {
        ok: false,
        fieldErrors: {
          productionQuantity: ["Quantity is required for batch mode"],
        },
      };
    }
  } else if (productionQuantity != null && productionQuantity < 0) {
    return {
      ok: false,
      fieldErrors: {
        productionQuantity: ["Quantity must be zero or positive"],
      },
    };
  }
  return { ok: true };
}

export function parseBatchCreateBody(data: unknown) {
  const parsed = batchCreateBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  const qtyCheck = validateModeQuantity(
    parsed.data.mode,
    parsed.data.productionQuantity,
  );
  if (!qtyCheck.ok) {
    return { ok: false as const, error: { fieldErrors: qtyCheck.fieldErrors } };
  }
  if (parsed.data.closePattern === "explicit" && !parsed.data.closeAt) {
    return {
      ok: false as const,
      error: {
        fieldErrors: { closeAt: ["Explicit close time is required"] },
      },
    };
  }
  return { ok: true as const, value: parsed.data };
}

export function parseBatchPatchBody(data: unknown) {
  const parsed = batchPatchBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  if (parsed.data.mode != null && parsed.data.productionQuantity != null) {
    const qtyCheck = validateModeQuantity(
      parsed.data.mode,
      parsed.data.productionQuantity,
    );
    if (!qtyCheck.ok) {
      return {
        ok: false as const,
        error: { fieldErrors: qtyCheck.fieldErrors },
      };
    }
  }
  return { ok: true as const, value: parsed.data };
}

export function parseWizardBatchBody(data: unknown) {
  const parsed = wizardBatchBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  const qtyCheck = validateModeQuantity(
    parsed.data.mode,
    parsed.data.productionQuantity,
  );
  if (!qtyCheck.ok) {
    return { ok: false as const, error: { fieldErrors: qtyCheck.fieldErrors } };
  }
  return { ok: true as const, value: parsed.data };
}