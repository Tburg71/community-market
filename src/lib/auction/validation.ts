import { z } from "zod";

import {
  BID_CANCEL_REASON_REQUIRED_MESSAGE,
  BID_CONFIRM_WINDOW_MESSAGE,
} from "./types";

const isoDate = z.string().datetime();

export const createAuctionBodySchema = z.object({
  batchId: z.string().min(1),
  quantity: z.number().int(),
  reserveCents: z.number().int().nullable().optional(),
  endsAt: isoDate,
  confirmWindowHours: z.number().int().optional(),
});

export const patchAuctionBodySchema = z
  .object({
    reserveCents: z.number().int().nullable().optional(),
    endsAt: isoDate.optional(),
    confirmWindowHours: z.number().int().optional(),
  })
  .refine(
    (value) =>
      value.reserveCents !== undefined ||
      value.endsAt !== undefined ||
      value.confirmWindowHours !== undefined,
    { message: "At least one field is required" },
  );

export const cancelAuctionBodySchema = z.object({
  reason: z.string().trim().min(1, BID_CANCEL_REASON_REQUIRED_MESSAGE),
});

export type CreateAuctionBody = z.infer<typeof createAuctionBodySchema>;
export type PatchAuctionBody = z.infer<typeof patchAuctionBodySchema>;

export function parseCreateAuctionBody(
  json: unknown,
):
  | { ok: true; value: CreateAuctionBody }
  | { ok: false; error: Record<string, string> } {
  const parsed = createAuctionBodySchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: flattenZod(parsed.error) };
  }
  if (parsed.data.quantity < 1) {
    return { ok: false, error: { quantity: "Quantity must be at least 1" } };
  }
  if (
    parsed.data.reserveCents != null &&
    parsed.data.reserveCents < 0
  ) {
    return { ok: false, error: { reserveCents: "Reserve must be zero or greater" } };
  }
  return { ok: true, value: parsed.data };
}

export function parsePatchAuctionBody(
  json: unknown,
):
  | { ok: true; value: PatchAuctionBody }
  | { ok: false; error: Record<string, string> } {
  const parsed = patchAuctionBodySchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: flattenZod(parsed.error) };
  }
  if (
    parsed.data.reserveCents != null &&
    parsed.data.reserveCents < 0
  ) {
    return { ok: false, error: { reserveCents: "Reserve must be zero or greater" } };
  }
  return { ok: true, value: parsed.data };
}

export function parseCancelAuctionBody(
  json: unknown,
):
  | { ok: true; value: { reason: string } }
  | { ok: false; error: Record<string, string> } {
  const parsed = cancelAuctionBodySchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: flattenZod(parsed.error) };
  }
  return { ok: true, value: parsed.data };
}

export function validateConfirmWindowHours(
  hours: number,
  minHours: number,
  maxHours: number,
): string | null {
  if (!Number.isInteger(hours) || hours < minHours || hours > maxHours) {
    return BID_CONFIRM_WINDOW_MESSAGE;
  }
  return null;
}

export function validateEndsBeforeBatchClose(input: {
  endsAt: Date;
  confirmWindowHours: number;
  batchCloseAt: Date;
}): string | null {
  const confirmDeadline = new Date(
    input.endsAt.getTime() + input.confirmWindowHours * 3_600_000,
  );
  if (confirmDeadline.getTime() > input.batchCloseAt.getTime()) {
    return `The bid must end at least ${input.confirmWindowHours} hours before the batch closes.`;
  }
  return null;
}

function flattenZod(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0]?.toString() ?? "body";
    if (!out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}