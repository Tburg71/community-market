/** Stable keys persisted on `SmsMessage.template_key` (§8.2). */
export const SMS_TEMPLATE_KEYS = {
  orderCreated: "order_created",
  orderCancelled: "order_cancelled",
  tradeOffer: "trade_offer",
  queueJoined: "queue_joined",
  queuePromoted: "queue_promoted",
  batchReadyPickup: "batch_ready_pickup",
  batchReadyDelivery: "batch_ready_delivery",
  pickupReminder: "pickup_reminder",
  bidHigh: "bid_high",
  bidClosedProvisionalWinner: "bid_closed_provisional_winner",
  bidClosedNextProvisional: "bid_closed_next_provisional",
  bidClosedNoWinner: "bid_closed_no_winner",
  bidClosedByPurchase: "bid_closed_by_purchase",
  bidCancelled: "bid_cancelled",
  keywordNewProduct: "keyword_new_product",
  keywordNewBatch: "keyword_new_batch",
  keywordNewSkillWanted: "keyword_new_skill_wanted",
  productSubscriptionBatch: "product_subscription_batch",
  keywordDigest: "keyword_digest",
  planExpiringSoon: "plan_expiring_soon",
  planExpired: "plan_expired",
  planUpdated: "plan_updated",
  producerCapLifoPause: "producer_cap_lifo_pause",
  batchCancelled: "batch_cancelled",
  producerApplicationApproved: "producer_application_approved",
  producerApplicationDenied: "producer_application_denied",
  orderTrustRatingPrompt: "order_trust_rating_prompt",
  queueExpired: "queue_expired",
} as const;

export type SmsTemplateKey =
  (typeof SMS_TEMPLATE_KEYS)[keyof typeof SMS_TEMPLATE_KEYS];