import type { FulfillmentKind, OrderStatus, PaymentPref } from "@prisma/client";

import type { OrderTimelineEvent } from "./order-detail-types";
import type { OrderTrustRatingStateDto } from "@/lib/trust/trust-rating-types";

export type ProducerOrderListItemDto = {
  ref: string;
  displayRef: string;
  status: OrderStatus;
  statusLabel: string;
  buyerFirstName: string;
  productSummary: string;
  quantity: number;
  pickupDateLabel: string;
  placedLine: string;
  fulfillmentMethod: FulfillmentKind;
  paymentLine: string;
  deliveryFeeLabel: string | null;
};

export type ProducerOrderListGroupDto = {
  bucket: "today" | "next" | "later" | "past" | "unknown";
  bucketLabel: string;
  orders: ProducerOrderListItemDto[];
};

export type ProducerOrderBatchFilterHeaderDto = {
  batchId: string;
  productName: string;
  subtitleLine: string;
};

export type ProducerOrderDetailDto = {
  ref: string;
  displayRef: string;
  status: OrderStatus;
  statusLabel: string;
  fulfillmentMethod: FulfillmentKind;
  paymentPreference: PaymentPref;
  paymentLine: string;
  confirmedTotalCents: number;
  confirmedTotalLabel: string;
  settledAmountCents: number | null;
  settledNotes: string | null;
  memberNote: string | null;
  buyerFirstName: string;
  buyerPhoneE164: string;
  buyerPhoneDisplay: string;
  buyerPostalCode: string | null;
  pickup: {
    dateLabel: string;
    timeLabel: string;
    locationLabel: string | null;
    addressLine: string;
  } | null;
  delivery: {
    zipLine: string;
  } | null;
  timeline: OrderTimelineEvent[];
  batchId: string | null;
  batchLabel: string | null;
  batchStatusLabel: string | null;
  mtoOfferingBatchId: string | null;
  canMarkPickedUp: boolean;
  canEditSettled: boolean;
  canCancel: boolean;
  trustRating: OrderTrustRatingStateDto | null;
  skillLabels: string[];
  items: Array<{
    productId: string;
    name: string;
    sizeLine: string;
    quantity: number;
    linePriceLabel: string;
    imageUrl: string | null;
  }>;
};