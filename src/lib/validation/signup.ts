import { z } from "zod";

import { toE164UsPhone } from "@/lib/phone";

export const signupBodySchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(1),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "ZIP must be a 5-digit US code")
    .optional()
    .or(z.literal("")),
  inviteCode: z.string().trim().optional(),
});

export type SignupBody = z.infer<typeof signupBodySchema>;

export function parseSignupBody(data: unknown) {
  const parsed = signupBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  const phoneE164 = toE164UsPhone(parsed.data.phone);
  if (!phoneE164) {
    return {
      ok: false as const,
      error: { fieldErrors: { phone: ["Enter a valid US phone number"] } },
    };
  }
  return {
    ok: true as const,
    value: {
      ...parsed.data,
      phoneE164,
      postalCode: parsed.data.postalCode?.length
        ? parsed.data.postalCode
        : null,
    },
  };
}