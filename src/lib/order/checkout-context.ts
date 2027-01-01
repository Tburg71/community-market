import { resolveEffectiveBatchAvailableQuantity } from "@/lib/batch/capacity-pool";
import { findCase3Pool, isCase3AnchorBatch } from "@/lib/batch/case3-pool";
import { loadMtoOfferingDynamicCapacity } from "@/lib/batch/mto-eligible-pickup-dates-service";
import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import { isMtoOfferingBatch } from "@/lib/batch/mto-slice";
import { memberBuyableBatchWhere } from "@/lib/batch/producer-batch-retention";
import { isBatchCloseDue } from "@/lib/batch/transitions";
import { resolveEffectiveProductDelivery } from "@/lib/delivery-config/inheritance";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { prisma } from "@/lib/db";
import {
  pickupWindowStart,
  readBuyNowPriceCents,
} from "@/lib/member/browse-catalog";
import {
  evaluateDeliveryEligibilityWithFee,
  type DeliveryEligibility,
} from "@/lib/member/delivery-eligibility";
import {
  formatPrice,
  formatSizeLine,
  type ProductDetailBatch,
} from "@/lib/member/product-detail-service";

import { batchHasActiveBids } from "./active-bids";

function pickupEndTs(window: unknown): Date | null {
  if (
    typeof window === "object" &&
    window !== null &&
    "end_ts" in window &&
    typeof (window as { end_ts?: string }).end_ts === "string"
  ) {
    const d = new Date((window as { end_ts: string }).end_ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export type CheckoutContextDto = {
  isMtoOffering: boolean;
  isCase3ReadyNow: boolean;
  offeringBatchId: string | null;
  product: {
    id: string;
    name: string;
    sizeLine: string;
    priceCents: number | null;
    producerDisplayName: string;
    thumbnailUrl: string | null;
    acceptTrade: boolean;
  };
  batch: ProductDetailBatch & {
    maxQuantity: number | null;
    hasActiveBid: boolean;
  };
  deliveryEligibility: DeliveryEligibility;
  deliveryFeeCents: number | null;
  paymentOptions: Array<"cash" | "trade" | "either">;
};

export async function loadCheckoutContext(
  memberId: string,
  productId: string,
  batchId: string,
  saleChannel: "buy_now" | "trade" = "buy_now",
): Promise<CheckoutContextDto | null> {
  const [person, batch] = await Promise.all([
    prisma.person.findUnique({
      where: { id: memberId },
      select: { postalCode: true },
    }),
    prisma.batch.findFirst({
      where: {
        id: batchId,
        productId,
        paused: false,
        ...memberBuyableBatchWhere,
      },
      include: {
        product: {
          include: {
            channels: true,
            media: { orderBy: { position: "asc" } },
            producer: {
              select: {
                displayName: true,
                producerDeliveryConfig: true,
              },
            },
          },
        },
        pickupLocation: true,
      },
    }),
  ]);

  if (!person || !batch || batch.product.status !== "active") {
    return null;
  }

  const checkoutNow = new Date();
  if (
    !isBatchAcceptingOrders({
      status: batch.status,
      paused: batch.paused,
      closeAt: batch.closeAt,
      openAt: batch.openAt,
      now: checkoutNow,
    })
  ) {
    return null;
  }

  const product = batch.product;
  const priceCents = readBuyNowPriceCents(product.channels);
  const acceptTrade =
    product.channels.find((c) => c.channel === "trade")?.enabled ?? false;

  if (saleChannel === "trade") {
    if (!acceptTrade) return null;
  } else if (priceCents === null) {
    return null;
  }

  const deliveryConfig = serializeDeliveryConfig(
    product.producer.producerDeliveryConfig,
  );
  const effective = resolveEffectiveProductDelivery(product, deliveryConfig);
  const deliveryEligibility = evaluateDeliveryEligibilityWithFee(
    effective,
    person.postalCode,
  );

  const isMtoOffering = isMtoOfferingBatch(batch);
  const case3Pool = await findCase3Pool(batch.creationEventId);
  const isCase3ReadyNow =
    case3Pool != null &&
    isCase3AnchorBatch(batch, true);

  const mtoDynamicCapacity = isMtoOffering
    ? await loadMtoOfferingDynamicCapacity(batch.id, checkoutNow)
    : null;

  const start = pickupWindowStart(batch.effectivePickupWindow);
  const end = pickupEndTs(batch.effectivePickupWindow);

  const effectiveAvailableQuantity = isMtoOffering
    ? null
    : await resolveEffectiveBatchAvailableQuantity(
        batch.creationEventId,
        batch.availableQuantity,
      );

  const soldOut = isMtoOffering
    ? mtoDynamicCapacity != null &&
      !mtoDynamicCapacity.hasCapacityForQuantity(1)
    : batch.mode === "batch" && (effectiveAvailableQuantity ?? 0) <= 0;
  const orderingClosed =
    batch.status === "open" && isBatchCloseDue(batch.closeAt, checkoutNow);

  const mtoMaxQty =
    mtoDynamicCapacity?.maxSingleDayRemaining != null
      ? Math.min(99, mtoDynamicCapacity.maxSingleDayRemaining)
      : 99;
  const maxQuantity = isMtoOffering
    ? mtoMaxQty
    : isCase3ReadyNow
      ? (case3Pool?.availableQuantity ?? effectiveAvailableQuantity)
      : effectiveAvailableQuantity;
  const displayAvailableQuantity = isMtoOffering
    ? (mtoDynamicCapacity?.totalRemaining ?? null)
    : effectiveAvailableQuantity;

  const hasActiveBid = await batchHasActiveBids(prisma, batch.id);

  const thumbnail =
    product.media.find((m) => m.kind === "image") ?? product.media[0] ?? null;

  const paymentOptions: CheckoutContextDto["paymentOptions"] = acceptTrade
    ? ["cash", "trade", "either"]
    : ["cash", "either"];

  return {
    isMtoOffering,
    isCase3ReadyNow,
    offeringBatchId: isMtoOffering ? batch.id : null,
    product: {
      id: product.id,
      name: product.name,
      sizeLine: formatSizeLine(
        product.sizeValue.toString(),
        product.sizeUnit,
        product.sizeUnitNote,
      ),
      priceCents,
      producerDisplayName: product.producer.displayName,
      thumbnailUrl: thumbnail?.url ?? null,
      acceptTrade,
    },
    batch: {
      id: batch.id,
      status: batch.status,
      mode: batch.mode,
      availableQuantity: displayAvailableQuantity,
      pickupStart: start?.toISOString() ?? null,
      pickupEnd: end?.toISOString() ?? null,
      pickupLabel: isMtoOffering || isCase3ReadyNow
        ? "Choose pickup date below"
        : start
          ? new Intl.DateTimeFormat("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            }).format(start)
          : "TBD",
      locationLabel:
        batch.pickupLocation.label ?? batch.pickupLocation.streetAddress,
      city: batch.pickupLocation.city,
      postalCode: batch.pickupLocation.postalCode,
      state: batch.pickupLocation.state,
      soldOut,
      orderingClosed: orderingClosed,
      acceptingOrders: true,
      closeAt: batch.closeAt.toISOString(),
      maxQuantity,
      hasActiveBid,
      openAuction: null,
    },
    deliveryEligibility,
    deliveryFeeCents: effective.deliveryFeeCents,
    paymentOptions,
  };
}

export { formatPrice };