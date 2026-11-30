import { z } from "zod";

export const US_ZIP_REGEX = /^\d{5}$/;

const zipListSchema = z
  .array(z.string().regex(US_ZIP_REGEX, "ZIP must be 5 digits"))
  .max(200)
  .optional()
  .nullable();

export const deliveryConfigPatchSchema = z.object({
  deliveryAvailableDefault: z.boolean().optional(),
  deliveryRadiusZips: zipListSchema,
  deliveryFeeCents: z.number().int().nonnegative().optional().nullable(),
});

export type DeliveryConfigPatchBody = z.infer<typeof deliveryConfigPatchSchema>;

export function parseDeliveryConfigPatch(data: unknown) {
  const parsed = deliveryConfigPatchSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  const value = { ...parsed.data };
  if (value.deliveryRadiusZips !== undefined && value.deliveryRadiusZips) {
    value.deliveryRadiusZips = [...new Set(value.deliveryRadiusZips)].sort();
  }
  return { ok: true as const, value };
}

export function parseZipTagInput(raw: string): string | null {
  const token = raw.replace(/,/g, " ").trim();
  if (!token) return null;
  if (!US_ZIP_REGEX.test(token)) return null;
  return token;
}

export function normalizeZipList(
  value: unknown,
): string[] | null {
  if (value === null || value === undefined) return null;
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && US_ZIP_REGEX.test(item)) {
      out.push(item);
    }
  }
  return out.length > 0 ? [...new Set(out)].sort() : [];
}