import { formatPrice, formatSizeLine } from "@/lib/member/product-detail-service";
import { prisma } from "@/lib/db";
import {
  buildOrderTimeline,
  formatOrderDisplayRef,
  formatPickupAddressLine,
  orderStatusBadgeLabel,
} from "@/lib/order/order-member-display";

export type AdminOrderTrustRatingRow = {
  id: string;
  raterName: string;
  rateeName: string;
  score: number;
  voided: boolean;
  voidedAt: string | null;
  submittedAt: string;
};

export type AdminOrderLineItemDto = {
  productId: string;
  name: string;
  quantity: number;
  sizeLine: string;
  linePriceLabel: string;
};

export type AdminOrderDetailDto = {
  ref: string;
  displayRef: string;
  status: string;
  statusLabel: string;
  memberName: string;
  memberEmail: string;
  producerName: string;
  productName: string;
  items: AdminOrderLineItemDto[];
  fulfillmentMethod: string;
  buyerPostalCode: string | null;
  pickupAddressLine: string | null;
  pickupLabel: string | null;
  timeline: ReturnType<typeof buildOrderTimeline>;
  trustRatings: AdminOrderTrustRatingRow[];
  canVoidTrust: boolean;
};

type PickupSnapshot = {
  label?: string | null;
  streetAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  effectivePickupWindow?: unknown;
};

export async function loadAdminOrderDetail(
  orderRef: string,
): Promise<AdminOrderDetailDto | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderRef },
    include: {
      member: { select: { displayName: true, email: true, postalCode: true } },
      producer: { select: { displayName: true } },
      batch: {
        select: {
          effectivePickupWindow: true,
          pickupLocation: {
            select: {
              label: true,
              streetAddress: true,
              city: true,
              state: true,
              postalCode: true,
            },
          },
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
            },
          },
        },
      },
      trustRatings: {
        include: {
          rater: { select: { displayName: true } },
          ratee: { select: { displayName: true } },
        },
      },
    },
  });

  if (!order) return null;

  const snapshot = order.pickupLocationSnapshot as PickupSnapshot | null;
  const pickupLocation = order.batch?.pickupLocation;

  const streetAddress =
    snapshot?.streetAddress ?? pickupLocation?.streetAddress ?? "";
  const city = snapshot?.city ?? pickupLocation?.city ?? "";
  const state = snapshot?.state ?? pickupLocation?.state ?? "";
  const postalCode =
    snapshot?.postalCode ?? pickupLocation?.postalCode ?? "";

  const pickupAddressLine =
    order.fulfillmentMethod === "pickup" && streetAddress ?
      formatPickupAddressLine({ streetAddress, city, state, postalCode })
    : null;

  const pickupLabel =
    order.fulfillmentMethod === "pickup" ?
      (snapshot?.label ?? pickupLocation?.label ?? null)
    : null;

  const productName = order.items[0]?.product.name ?? "Order";

  const items: AdminOrderLineItemDto[] = order.items.map((item) => {
    const sizeLine = formatSizeLine(
      item.product.sizeValue.toString(),
      item.product.sizeUnit,
      item.product.sizeUnitNote,
    );
    const lineCents = item.quantity * item.unitPriceCents;
    return {
      productId: item.product.id,
      name: item.product.name,
      quantity: item.quantity,
      sizeLine,
      linePriceLabel: formatPrice(lineCents) ?? "$0.00",
    };
  });

  const trustRatings: AdminOrderTrustRatingRow[] = order.trustRatings.map(
    (row) => ({
      id: row.id,
      raterName: row.rater.displayName,
      rateeName: row.ratee.displayName,
      score: row.score,
      voided: row.voidedAt != null,
      voidedAt: row.voidedAt?.toISOString() ?? null,
      submittedAt: row.submittedAt.toISOString(),
    }),
  );

  const hasActiveRatings = trustRatings.some((r) => !r.voided);

  return {
    ref: order.id,
    displayRef: formatOrderDisplayRef(order.id),
    status: order.status,
    statusLabel: orderStatusBadgeLabel(order.status),
    memberName: order.member.displayName,
    memberEmail: order.member.email,
    producerName: order.producer.displayName,
    productName,
    items,
    fulfillmentMethod: order.fulfillmentMethod,
    buyerPostalCode:
      order.fulfillmentMethod === "delivery" ? order.member.postalCode : null,
    pickupAddressLine,
    pickupLabel,
    timeline: buildOrderTimeline({
      status: order.status,
      requestedAt: order.requestedAt.toISOString(),
      readyAt: order.readyAt?.toISOString() ?? null,
      pickedUpAt: order.pickedUpAt?.toISOString() ?? null,
    }),
    trustRatings,
    canVoidTrust: trustRatings.length > 0 && hasActiveRatings,
  };
}