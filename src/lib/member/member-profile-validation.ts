import { z } from "zod";

import { US_ZIP_REGEX } from "@/lib/delivery-config/validation";

export const memberProfilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  postalCode: z
    .string()
    .regex(US_ZIP_REGEX, "ZIP must be 5 digits")
    .optional()
    .nullable(),
});

export type MemberProfilePatch = z.infer<typeof memberProfilePatchSchema>;

export function parseMemberProfilePatch(data: unknown) {
  const parsed = memberProfilePatchSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}