import { z } from "zod";

export const imageUploadRequestSchema = z.object({
  contentType: z
    .string()
    .refine((v) => v === "image/webp", "Only WebP uploads are accepted"),
  bytes: z
    .number()
    .int()
    .positive()
    .max(20_000_000, "Upload too large before processing"),
  productId: z.string().optional().nullable(),
});

export const videoUploadRequestSchema = z.object({
  productId: z.string().optional().nullable(),
});

export function parseImageUploadRequest(data: unknown) {
  const parsed = imageUploadRequestSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}

export function parseVideoUploadRequest(data: unknown) {
  const parsed = videoUploadRequestSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}