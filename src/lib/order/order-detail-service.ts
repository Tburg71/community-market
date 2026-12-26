import { resolveEffectiveBatchAvailableQuantity } from "@/lib/batch/capacity-pool";
import { pickupLocalDateFromWindowStart } from "@/lib/batch/mto-eligible-pickup-dates";
import { prisma } from "@/lib/db";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import {
  formatPrice,
  formatSizeLine,
} from "@/lib/member/product-detail-service";

import { buildOrderTrustRatingState } from "@/lib/trust/trust-rating-view";

import { loadRovingSiblingOfferingOptions } from "./order-edit-roving";
import type { OrderDetailDto, OrderEditContextDto } from "./order-detail-types";
import {
  buildOrderTimeline,
  canMemberCancelOrder,
  canMemberEditOrder,
  canMemberConfirmReceipt,
  formatOrderDisplayRef,
  formatPaymentPreferenceLabel,
  formatPickupAddressLine,
  formatUsPhoneDisplay,
  orderStatusBadgeLabel,
  paymentQrDisclaimer,
  paymentQrPlatformLabel,
  shouldShowPaymentQrs,
} from "./order-member-display";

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

function formatPickupLabel(start: Date | null): string {
  if (!start) return "TBD";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(start);
}

function formatPickupTime(start: Date | null, end: Date | null): string {
  if (!start) return "";
  const fmt: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
  };
  const startLabel = new Intl.DateTimeFormat("en-US", fmt).format(start);
  if (!end) return startLabel;
  const endLabel = new Intl.DateTimeFormat("en-US", fmt).format(end);
  return `${startLabel}–${endLabel}`;
}

type PickupSnapshot = {
  label?: string | null;
  streetAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  effectivePickupWindow?: unknown;
};

export async function loadMemberOrderDetail(
  memberId: string,
  orderRef: string,
  now: Date = new Date(),
): Promise<OrderDetailDto | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderRef, memberId },
    include: {
      member: { select: { postalCode: true, displayName: true } },
      producer: {
        select: {
          id: true,
          displayName: true,
          phoneE164: true,
          paymentQrs: {
            where: { status: "active" },
            orderBy: { createdAt: "asc" },
          },
        },
      },
      skillsWanted: { select: { skillWantedId: true }, take: 1 },
      batch: {
        select: {
          id: true,
          mode: true,
          status: true,
          closeAt: true,
          creationEventId: true,
          availableQuantity: true,
          sourceOfferingBatchId: true,
          effectivePickupWindow: true,
          pickupLocation: {
            select: {
              label: true,
              streetAddress: true,
              city: true,
              state: true,
              postalCode: true,
              notes: true,
            },
          },
        },
      },
      trustRatings: {
        select: {
          raterId: true,
          rateeId: true,
          score: true,
          feedbackText: true,
          submittedAt: true,
          voidedAt: true,
        },
      },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sizeValue: true,
              sizeUnit: true,
              sizeUnitNote: true,
              media: {
                orderBy: { position: "asc" },
                take: 1,
                select: { url: true, kind: true },
              },
            },
          },
        },
      },
    },
  });

  if (!order || order.items.length === 0) {
    return null;
  }

  const systemConfig = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: { trustRatingWindowDays: true },
  });
  const windowDays = systemConfig?.trustRatingWindowDays ?? 14;

  const snapshot = order.pickupLocationSnapshot as PickupSnapshot | null;
  const pickupLocation = order.batch?.pickupLocation;

  const streetAddress =
    snapshot?.streetAddress ?? pickupLocation?.streetAddress ?? "";
  const city = snapshot?.city ?? pickupLocation?.city ?? "";
  const state = snapshot?.state ?? pickupLocation?.state ?? "";
  const postalCode =
    snapshot?.postalCode ?? pickupLocation?.postalCode ?? "";

  const windowSource =
    snapshot?.effectivePickupWindow ?? order.batch?.effectivePickupWindow;
  const pickupStart = pickupWindowStart(windowSource);
  const pickupEnd = pickupEndTs(windowSource);

  const itemsSubtotalCents = order.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceCents,
    0,
  );
  const deliveryFee = order.deliveryFeeCents ?? 0;
  const confirmedTotalCents = itemsSubtotalCents + deliveryFee;
  const confirmedTotalLabel = formatPrice(confirmedTotalCents) ?? "$0.00";

  const cancellable = canMemberCancelOrder(order, order.batch, now);
  const editable = canMemberEditOrder(order, order.batch, now);
  const canConfirmReceipt = canMemberConfirmReceipt(order);

  const itemQty = order.items.reduce((sum, row) => sum + row.quantity, 0);
  let edit: OrderEditContextDto | null = null;
  if (editable) {
    if (order.skillsWanted.length > 0) {
      edit = {
        kind: "note_only",
        quantity: itemQty,
        maxQuantity: null,
        memberNote: order.memberNote,
      };
    } else if (order.batch) {
      const isMtoSlice =
        order.batch.mode === "made_to_order" &&
        order.batch.sourceOfferingBatchId != null;
      if (isMtoSlice && order.batch.pickupLocation) {
        const pickupStart = pickupWindowStart(order.batch.effectivePickupWindow);
        const pickupLocalDate =
          pickupStart && order.batch.pickupLocation
            ? pickupLocalDateFromWindowStart(
                pickupStart,
                order.batch.pickupLocation.state,
              )
            : null;
        const offeringBatchId = order.batch.sourceOfferingBatchId!;
        const siblings = await loadRovingSiblingOfferingOptions(
          order.batch.creationEventId,
          offeringBatchId,
        );
        if (pickupLocalDate) {
          edit = {
            kind: "mto",
            quantity: itemQty,
            maxQuantity: 999,
            memberNote: order.memberNote,
            mto: {
              offeringBatchId,
              pickupLocalDate,
              rovingSiblings: siblings.length > 1 ? siblings : [],
            },
          };
        }
      } else if (order.batch.mode === "batch") {
        const available = await resolveEffectiveBatchAvailableQuantity(
          order.batch.creationEventId,
          order.batch.availableQuantity,
        );
        edit = {
          kind: "batch",
          quantity: itemQty,
          maxQuantity:
            available != null ? itemQty + available : null,
          memberNote: order.memberNote,
        };
      }
    }
  }
  const showPaymentQrs =
    shouldShowPaymentQrs(order.status) && order.status !== "cancelled";

  const paymentQrs = showPaymentQrs
    ? order.producer.paymentQrs.map((qr) => ({
        id: qr.id,
        platform: qr.platform,
        platformLabel: paymentQrPlatformLabel(qr.platform),
        handle: qr.handle,
        qrImageUrl: qr.qrImageUrl,
        label: qr.label,
      }))
    : [];

  const requestedAt = order.requestedAt.toISOString();
  const readyAt = order.readyAt?.toISOString() ?? null;
  const pickedUpAt = order.pickedUpAt?.toISOString() ?? null;

  return {
    ref: order.id,
    displayRef: formatOrderDisplayRef(order.id),
    status: order.status,
    statusLabel: orderStatusBadgeLabel(order.status),
    fulfillmentMethod: order.fulfillmentMethod,
    paymentPreference: order.paymentPreference,
    paymentLine: formatPaymentPreferenceLabel(
      order.paymentPreference,
      confirmedTotalLabel,
    ),
    confirmedTotalLabel,
    memberNote: order.memberNote,
    producerDisplayName: order.producer.displayName,
    producerPhoneE164: order.producer.phoneE164,
    producerPhoneDisplay: formatUsPhoneDisplay(order.producer.phoneE164),
    pickup:
      order.fulfillmentMethod === "pickup" && streetAddress
        ? {
            dateLabel: formatPickupLabel(pickupStart),
            timeLabel: formatPickupTime(pickupStart, pickupEnd),
            locationLabel:
              snapshot?.label ?? pickupLocation?.label ?? null,
            addressLine: formatPickupAddressLine({
              streetAddress,
              city,
              state,
              postalCode,
            }),
            arrivalNote: pickupLocation?.notes ?? null,
          }
        : null,
    delivery:
      order.fulfillmentMethod === "delivery" && order.member.postalCode
        ? { buyerPostalCode: order.member.postalCode }
        : order.fulfillmentMethod === "delivery"
          ? { buyerPostalCode: "—" }
          : null,
    paymentQrs,
    qrDisclaimer: showPaymentQrs
      ? paymentQrDisclaimer(order.producer.displayName)
      : null,
    showPaymentQrs,
    timeline: buildOrderTimeline({
      status: order.status,
      requestedAt,
      readyAt,
      pickedUpAt,
    }),
    cancellable,
    editable,
    edit,
    canConfirmReceipt,
    trustRating: buildOrderTrustRatingState({
      orderStatus: order.status,
      pickedUpAt: order.pickedUpAt,
      windowDays,
      now,
      viewerId: memberId,
      memberId: order.memberId,
      producerId: order.producer.id,
      memberDisplayName: order.member.displayName,
      producerDisplayName: order.producer.displayName,
      ratings: order.trustRatings,
    }),
    items: order.items.map((item) => {
      const image =
        item.product.media.find((m) => m.kind === "image") ??
        item.product.media[0] ??
        null;
      const lineCents = item.quantity * item.unitPriceCents;
      return {
        productId: item.product.id,
        name: item.product.name,
        sizeLine: formatSizeLine(
          item.product.sizeValue.toString(),
          item.product.sizeUnit,
          item.product.sizeUnitNote,
        ),
        quantity: item.quantity,
        linePriceLabel: formatPrice(lineCents) ?? "",
        imageUrl: image?.url ?? null,
      };
    }),
  };
}