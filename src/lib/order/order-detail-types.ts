import type {
  FulfillmentKind,
  OrderStatus,
  PaymentPref,
  PaymentQrPlatform,
} from "@prisma/client";

import type { OrderTrustRatingStateDto } from "@/lib/trust/trust-rating-types";

export type OrderTimelineEvent = {
  key: string;
  label: string;
  at: string | null;
};

export type OrderDetailItemDto = {
  productId: string;
  name: string;
  sizeLine: string;
  quantity: number;
  linePriceLabel: string;
  imageUrl: string | null;
};

export type OrderDetailPaymentQrDto = {
  id: string;
  platform: PaymentQrPlatform;
  platformLabel: string;
  handle: string | null;
  qrImageUrl: string;
  label: string | null;
};

export type OrderEditRovingSiblingDto = {
  offeringBatchId: string;
  locationLabel: string | null;
  isCurrent: boolean;
};

export type OrderEditContextDto = {
  /** Note only, batch qty, or full MTO (date / roving location). */
  kind: "note_only" | "batch" | "mto";
  quantity: number;
  maxQuantity: number | null;
  memberNote: string | null;
  mto?: {
    offeringBatchId: string;
    pickupLocalDate: string;
    rovingSiblings: OrderEditRovingSiblingDto[];
  };
};

export type OrderDetailDto = {
  ref: string;
  displayRef: string;
  status: OrderStatus;
  statusLabel: string;
  fulfillmentMethod: FulfillmentKind;
  paymentPreference: PaymentPref;
  paymentLine: string;
  confirmedTotalLabel: string;
  memberNote: string | null;
  producerDisplayName: string;
  producerPhoneE164: string;
  producerPhoneDisplay: string;
  pickup: {
    dateLabel: string;
    timeLabel: string;
    locationLabel: string | null;
    addressLine: string;
    arrivalNote: string | null;
  } | null;
  delivery: {
    buyerPostalCode: string;
  } | null;
  paymentQrs: OrderDetailPaymentQrDto[];
  qrDisclaimer: string | null;
  showPaymentQrs: boolean;
  timeline: OrderTimelineEvent[];
  cancellable: boolean;
  editable: boolean;
  edit: OrderEditContextDto | null;
  canConfirmReceipt: boolean;
  trustRating: OrderTrustRatingStateDto | null;
  items: OrderDetailItemDto[];
};