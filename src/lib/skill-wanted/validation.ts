import { z } from "zod";

const skillSchema = z.string().trim().min(1, "Skill is required.").max(120);

const descriptionSchema = z
  .string()
  .trim()
  .max(300, "Description must be at most 300 characters.")
  .optional()
  .nullable()
  .transform((value) => value || null);

export const createSkillWantedBodySchema = z.object({
  skill: skillSchema,
  description: descriptionSchema,
});

export const patchSkillWantedBodySchema = z
  .object({
    skill: skillSchema.optional(),
    description: descriptionSchema,
  })
  .refine((data) => data.skill !== undefined || data.description !== undefined, {
    message: "Provide skill and/or description to update.",
  });

export type CreateSkillWantedBody = z.infer<typeof createSkillWantedBodySchema>;
export type PatchSkillWantedBody = z.infer<typeof patchSkillWantedBodySchema>;

function flattenZodError(error: z.ZodError) {
  return error.flatten();
}

export function parseCreateSkillWantedBody(data: unknown) {
  const parsed = createSkillWantedBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: flattenZodError(parsed.error) };
  }
  return { ok: true as const, value: parsed.data };
}

export function parsePatchSkillWantedBody(data: unknown) {
  const parsed = patchSkillWantedBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: flattenZodError(parsed.error) };
  }
  return { ok: true as const, value: parsed.data };
}