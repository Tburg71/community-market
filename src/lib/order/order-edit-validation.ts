import { z } from "zod";

import { MEMBER_NOTE_MAX_LENGTH } from "./types";

const pickupLocalDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "pickupLocalDate must be YYYY-MM-DD");

export const patchMemberOrderBodySchema = z
  .object({
    quantity: z.number().int().min(1).max(999).optional(),
    memberNote: z
      .string()
      .trim()
      .max(MEMBER_NOTE_MAX_LENGTH)
      .optional()
      .nullable(),
    pickupLocalDate: pickupLocalDateSchema.optional(),
    offeringBatchId: z.string().min(1).optional(),
  })
  .superRefine((body, ctx) => {
    const touched =
      body.quantity !== undefined ||
      body.memberNote !== undefined ||
      body.pickupLocalDate !== undefined ||
      body.offeringBatchId !== undefined;
    if (!touched) {
      ctx.addIssue({
        code: "custom",
        message: "At least one field must be provided.",
        path: [],
      });
    }
  });

export type PatchMemberOrderBody = z.infer<typeof patchMemberOrderBodySchema>;

export function parsePatchMemberOrderBody(
  data: unknown,
): { ok: true; data: PatchMemberOrderBody } | { ok: false; error: string } {
  const parsed = patchMemberOrderBodySchema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first?.message ?? "Invalid request body." };
  }
  return { ok: true, data: parsed.data };
}