import { FulfillmentKind, PaymentPref, SaleChannel } from "@prisma/client";
import { z } from "zod";

const fulfillmentSchema = z.enum([
  FulfillmentKind.pickup,
  FulfillmentKind.delivery,
]);

const paymentSchema = z.enum([
  PaymentPref.cash,
  PaymentPref.trade,
  PaymentPref.either,
]);

const saleChannelSchema = z.enum([SaleChannel.buy_now]);

export const createOrderBodySchema = z.object({
  batchId: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
  fulfillmentMethod: fulfillmentSchema,
  paymentPreference: paymentSchema,
  memberNote: z.string().trim().max(2000).optional().nullable(),
  saleChannel: saleChannelSchema.default(SaleChannel.buy_now),
});

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;

export function parseCreateOrderBody(data: unknown) {
  const parsed = createOrderBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}