import { FulfillmentKind, PaymentPref } from "@prisma/client";
import { z } from "zod";

import { MEMBER_NOTE_MAX_LENGTH } from "@/lib/order/types";

const fulfillmentSchema = z.enum([
  FulfillmentKind.pickup,
  FulfillmentKind.delivery,
]);

const paymentSchema = z.enum([
  PaymentPref.cash,
  PaymentPref.either,
  PaymentPref.qr,
]);

export const confirmAuctionWinBodySchema = z.object({
  fulfillmentMethod: fulfillmentSchema,
  paymentPreference: paymentSchema.default(PaymentPref.cash),
  memberNote: z
    .string()
    .trim()
    .max(MEMBER_NOTE_MAX_LENGTH)
    .optional()
    .nullable(),
});

export type ConfirmAuctionWinBody = z.infer<typeof confirmAuctionWinBodySchema>;

export function parseConfirmAuctionWinBody(data: unknown) {
  const parsed = confirmAuctionWinBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}