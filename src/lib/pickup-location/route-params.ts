import { z } from "zod";

const idSchema = z.string().min(1);

export function parsePickupLocationId(raw: string): string | null {
  const parsed = idSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}