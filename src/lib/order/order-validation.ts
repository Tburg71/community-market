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

const orderCoreSchema = z.object({
  batchId: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
  fulfillmentMethod: fulfillmentSchema,
  memberNote: z.string().trim().max(2000).optional().nullable(),
});

const buyNowOrderSchema = orderCoreSchema.extend({
  saleChannel: z.literal(SaleChannel.buy_now).default(SaleChannel.buy_now),
  paymentPreference: paymentSchema,
});

const tradeOrderSchema = orderCoreSchema.extend({
  saleChannel: z.literal(SaleChannel.trade),
  paymentPreference: z.literal(PaymentPref.trade),
});

export const createOrderBodySchema = z.preprocess((data) => {
  if (typeof data === "object" && data !== null && !("saleChannel" in data)) {
    return { ...data, saleChannel: SaleChannel.buy_now };
  }
  return data;
}, z.union([buyNowOrderSchema, tradeOrderSchema]));

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;

export function parseCreateOrderBody(data: unknown) {
  const parsed = createOrderBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}