import { z } from "zod";

import { normalizeProducerSlug, validateProducerSlug } from "./slug";

const slugField = z
  .string()
  .min(1)
  .max(80)
  .transform(normalizeProducerSlug)
  .refine((v) => validateProducerSlug(v) === null, {
    message: "Invalid slug",
  });

export const producerProfilePatchSchema = z
  .object({
    slug: slugField.optional(),
    tagline: z
      .string()
      .max(200, "Tagline must be at most 200 characters")
      .nullable()
      .optional(),
    logoMediaUploadId: z.string().min(1).nullable().optional(),
    profileVideoMediaUploadId: z.string().min(1).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export function parseProducerProfilePatch(data: unknown) {
  const parsed = producerProfilePatchSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}