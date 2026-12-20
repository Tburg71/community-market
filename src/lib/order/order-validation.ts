import { FulfillmentKind, PaymentPref, SaleChannel } from "@prisma/client";
import { z } from "zod";

import { MEMBER_NOTE_MAX_LENGTH } from "./types";

const fulfillmentSchema = z.enum([
  FulfillmentKind.pickup,
  FulfillmentKind.delivery,
]);

const paymentSchema = z.enum([
  PaymentPref.cash,
  PaymentPref.trade,
  PaymentPref.either,
]);

const pickupLocalDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "pickupLocalDate must be YYYY-MM-DD");

const orderCoreSchema = z.object({
  batchId: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
  fulfillmentMethod: fulfillmentSchema,
  offeringBatchId: z.string().min(1).optional().nullable(),
  pickupLocalDate: pickupLocalDateSchema.optional().nullable(),
  memberNote: z
    .string()
    .trim()
    .max(MEMBER_NOTE_MAX_LENGTH)
    .optional()
    .nullable(),
});

const buyNowOrderSchema = orderCoreSchema.extend({
  saleChannel: z.literal(SaleChannel.buy_now).default(SaleChannel.buy_now),
  paymentPreference: paymentSchema,
});

const productTradeOrderSchema = orderCoreSchema.extend({
  saleChannel: z.literal(SaleChannel.trade),
  paymentPreference: z.literal(PaymentPref.trade),
});

const skillsTradeOrderSchema = z.object({
  saleChannel: z.literal(SaleChannel.trade),
  paymentPreference: z.literal(PaymentPref.trade),
  skillWantedIds: z.array(z.string().min(1)).min(1),
  memberNote: z.string().trim().min(1).max(MEMBER_NOTE_MAX_LENGTH),
  fulfillmentMethod: fulfillmentSchema,
  productId: z.string().min(1).optional().nullable(),
  batchId: z.string().min(1).optional().nullable(),
});

export const createOrderBodySchema = z.preprocess((data) => {
  if (typeof data === "object" && data !== null && !("saleChannel" in data)) {
    return { ...data, saleChannel: SaleChannel.buy_now };
  }
  return data;
}, z.union([buyNowOrderSchema, productTradeOrderSchema, skillsTradeOrderSchema]));

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;
export type CreateProductOrderBody = z.infer<
  typeof buyNowOrderSchema | typeof productTradeOrderSchema
>;
export type CreateSkillsTradeOrderBody = z.infer<typeof skillsTradeOrderSchema>;

export function isSkillsTradeOrderBody(
  body: CreateOrderBody,
): body is CreateSkillsTradeOrderBody {
  return "skillWantedIds" in body;
}

export function parseCreateOrderBody(data: unknown) {
  const parsed = createOrderBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}