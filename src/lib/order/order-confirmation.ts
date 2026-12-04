import { prisma } from "@/lib/db";
import { formatPrice, formatSizeLine } from "@/lib/member/product-detail-service";
import { pickupWindowStart } from "@/lib/member/browse-catalog";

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
  const endLabel = new Intl.DateTimeFormat("en-US", fmt).format(new Date(end));
  return `${startLabel}–${endLabel}`;
}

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

export type OrderConfirmationDto = {
  ref: string;
  producerDisplayName: string;
  productName: string;
  sizeLine: string;
  quantity: number;
  linePrice: string;
  fulfillmentMethod: string;
  pickupLabel: string;
  pickupTime: string;
  locationLabel: string;
  isDelivery: boolean;
};

export async function loadOrderConfirmation(
  memberId: string,
  orderRef: string,
): Promise<OrderConfirmationDto | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderRef, memberId },
    include: {
      producer: { select: { displayName: true } },
      items: {
        include: {
          product: {
            select: {
              name: true,
              sizeValue: true,
              sizeUnit: true,
              sizeUnitNote: true,
            },
          },
        },
      },
      batch: {
        select: {
          effectivePickupWindow: true,
          pickupLocation: { select: { label: true, streetAddress: true } },
        },
      },
    },
  });

  if (!order || order.items.length === 0) {
    return null;
  }

  const item = order.items[0];
  const snapshot = order.pickupLocationSnapshot as {
    label?: string | null;
    streetAddress?: string;
    effectivePickupWindow?: unknown;
  } | null;

  const windowSource =
    snapshot?.effectivePickupWindow ?? order.batch?.effectivePickupWindow;
  const start = pickupWindowStart(windowSource);
  const end = pickupEndTs(windowSource);

  const locationLabel =
    snapshot?.label ??
    snapshot?.streetAddress ??
    order.batch?.pickupLocation.label ??
    order.batch?.pickupLocation?.streetAddress ??
    "Pickup location";

  return {
    ref: order.id,
    producerDisplayName: order.producer.displayName,
    productName: item.product.name,
    sizeLine: formatSizeLine(
      item.product.sizeValue.toString(),
      item.product.sizeUnit,
      item.product.sizeUnitNote,
    ),
    quantity: item.quantity,
    linePrice: formatPrice(item.unitPriceCents) ?? "",
    fulfillmentMethod: order.fulfillmentMethod,
    pickupLabel: formatPickupLabel(start),
    pickupTime: formatPickupTime(start, end),
    locationLabel,
    isDelivery: order.fulfillmentMethod === "delivery",
  };
}