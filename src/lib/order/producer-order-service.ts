import type { OrderStatus } from "@prisma/client";

import {
  formatProducerBatchGroupRowLabel,
  formatProducerBatchPickupDetailLine,
  MTO_OFFERING_GROUP_ROW_LABEL,
} from "@/lib/batch/producer-batch-display";
import { resolveProducerOrderFilterBatchIds } from "@/lib/batch/producer-batch-order-scope";
import { isMtoOfferingBatch } from "@/lib/batch/mto-slice";
import { producerBatchStatusLine } from "@/lib/batch/producer-status-label";
import { prisma } from "@/lib/db";
import { formatPrice, formatSizeLine } from "@/lib/member/product-detail-service";

import {
  assignPickupBuckets,
  bucketLabel,
  buildProducerOrderTimeline,
  buyerFirstName,
  calendarDayInTimezone,
  resolvePickupStartForOrder,
  resolveProducerTimezone,
  sortGroupsByBucket,
} from "./producer-order-display";
import type {
  ProducerOrderBatchFilterHeaderDto,
  ProducerOrderDetailDto,
  ProducerOrderListGroupDto,
  ProducerOrderListItemDto,
} from "./producer-order-types";
import {
  canMemberCancelOrder,
  formatOrderDisplayRef,
  formatOrderPlacedLine,
  formatPaymentPreferenceLabel,
  formatPickupAddressLine,
  formatUsPhoneDisplay,
  orderStatusBadgeLabel,
} from "./order-member-display";
import { canTransitionOrderToPickedUp } from "./order-transitions";
import { buildOrderTrustRatingState } from "@/lib/trust/trust-rating-view";

const orderListInclude = {
  member: { select: { displayName: true } },
  batch: {
    select: {
      effectivePickupWindow: true,
      closeAt: true,
      status: true,
      pickupLocation: { select: { state: true } },
    },
  },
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
  skillsWanted: {
    include: { skillWanted: { select: { skill: true } } },
  },
} as const;

type ListRow = Awaited<
  ReturnType<
    typeof prisma.order.findMany<{ include: typeof orderListInclude }>
  >
>[number];

function formatPickupLabelFromStart(start: Date | null): string {
  if (!start) return "TBD";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(start);
}

function formatPickupTimeRange(start: Date | null, end: Date | null): string {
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

function skillLabelsFromOrder(row: {
  skillsWanted: Array<{ skillWanted: { skill: string } }>;
}): string[] {
  return row.skillsWanted.map((entry) => entry.skillWanted.skill);
}

function productSummaryForOrder(row: ListRow): string {
  const item = row.items[0];
  if (item) {
    const size = formatSizeLine(
      item.product.sizeValue.toString(),
      item.product.sizeUnit,
      item.product.sizeUnitNote,
    );
    return `${item.product.name} · ${size}`;
  }
  const skills = skillLabelsFromOrder(row);
  if (skills.length > 0) {
    return skills.join(", ");
  }
  return "Order";
}

function totalQuantity(row: ListRow): number {
  return row.items.reduce((sum, item) => sum + item.quantity, 0);
}

function confirmedTotalCents(row: ListRow): number {
  const itemsSubtotal = row.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceCents,
    0,
  );
  return itemsSubtotal + (row.deliveryFeeCents ?? 0);
}

function listItemFromRow(
  row: ListRow,
  pickupDateLabel: string,
): ProducerOrderListItemDto {
  const totalCents = confirmedTotalCents(row);
  const totalLabel = formatPrice(totalCents) ?? "$0.00";
  const deliveryFee =
    row.deliveryFeeCents != null && row.deliveryFeeCents > 0
      ? `$${(row.deliveryFeeCents / 100).toFixed(2)} delivery fee`
      : null;

  return {
    ref: row.id,
    displayRef: formatOrderDisplayRef(row.id),
    status: row.status,
    statusLabel: orderStatusBadgeLabel(row.status),
    buyerFirstName: buyerFirstName(row.member.displayName),
    productSummary: productSummaryForOrder(row),
    quantity: totalQuantity(row),
    pickupDateLabel,
    placedLine: formatOrderPlacedLine(row.requestedAt.toISOString()),
    fulfillmentMethod: row.fulfillmentMethod,
    paymentLine: formatPaymentPreferenceLabel(row.paymentPreference, totalLabel),
    deliveryFeeLabel: deliveryFee,
  };
}

function statusMatchesFilter(
  status: OrderStatus,
  filter: OrderStatus | "all",
): boolean {
  return filter === "all" || status === filter;
}

export type ListProducerOrdersOptions = {
  batchId?: string;
  now?: Date;
};

export async function loadProducerOrderBatchFilterHeader(
  producerId: string,
  batchId: string,
): Promise<ProducerOrderBatchFilterHeaderDto | null> {
  const batch = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    select: {
      id: true,
      mode: true,
      sourceOfferingBatchId: true,
      effectivePickupWindow: true,
      product: { select: { name: true } },
      pickupLocation: { select: { state: true } },
    },
  });
  if (!batch) return null;

  const usState = batch.pickupLocation?.state ?? "IL";
  const subtitleLine =
    isMtoOfferingBatch(batch) ?
      MTO_OFFERING_GROUP_ROW_LABEL
    : formatProducerBatchPickupDetailLine(batch, usState);

  return {
    batchId: batch.id,
    productName: batch.product.name,
    subtitleLine,
  };
}

export async function listProducerOrders(
  producerId: string,
  statusFilter: OrderStatus | "all" = "all",
  options: ListProducerOrdersOptions = {},
): Promise<{
  groups: ProducerOrderListGroupDto[];
  batchFilterHeader: ProducerOrderBatchFilterHeaderDto | null;
}> {
  const now = options.now ?? new Date();
  let batchFilterHeader: ProducerOrderBatchFilterHeaderDto | null = null;
  let batchIdIn: string[] | undefined;

  if (options.batchId) {
    const batch = await prisma.batch.findFirst({
      where: { id: options.batchId, product: { producerId } },
      select: {
        id: true,
        mode: true,
        sourceOfferingBatchId: true,
        effectivePickupWindow: true,
        product: { select: { name: true } },
        pickupLocation: { select: { state: true } },
      },
    });
    if (!batch) {
      return { groups: [], batchFilterHeader: null };
    }
    const usState = batch.pickupLocation?.state ?? "IL";
    batchFilterHeader = {
      batchId: batch.id,
      productName: batch.product.name,
      subtitleLine:
        isMtoOfferingBatch(batch) ?
          MTO_OFFERING_GROUP_ROW_LABEL
        : formatProducerBatchPickupDetailLine(batch, usState),
    };
    batchIdIn = await resolveProducerOrderFilterBatchIds(prisma, batch);
    if (batchIdIn.length === 0) {
      return { groups: [], batchFilterHeader };
    }
  }

  const rows = await prisma.order.findMany({
    where: {
      producerId,
      ...(batchIdIn ? { batchId: { in: batchIdIn } } : {}),
    },
    include: orderListInclude,
    orderBy: { requestedAt: "desc" },
  });

  const filtered = rows.filter((row) =>
    statusMatchesFilter(row.status, statusFilter),
  );

  if (filtered.length === 0) {
    return { groups: [], batchFilterHeader };
  }

  const enriched = filtered.map((row) => {
    const pickupStart = resolvePickupStartForOrder({
      pickupLocationSnapshot: row.pickupLocationSnapshot,
      batchEffectivePickupWindow: row.batch?.effectivePickupWindow,
    });
    const timeZone = resolveProducerTimezone({
      pickupLocationSnapshot: row.pickupLocationSnapshot,
      pickupLocationState: row.batch?.pickupLocation.state,
    });
    const pickupDay =
      pickupStart ?
        calendarDayInTimezone(pickupStart, timeZone)
      : "unknown";
    return {
      row,
      pickupStart,
      pickupDay,
      timeZone,
      pickupDateLabel: formatPickupLabelFromStart(pickupStart),
    };
  });

  const todayDay = calendarDayInTimezone(
    now,
    enriched[0]?.timeZone ?? "America/Chicago",
  );

  const dayBuckets = assignPickupBuckets(
    enriched.map((e) => e.pickupDay).filter((d) => d !== "unknown"),
    todayDay,
  );

  const byBucket = new Map<ProducerOrderListGroupDto["bucket"], ListRow[]>();

  for (const entry of enriched) {
    const bucket: ProducerOrderListGroupDto["bucket"] =
      entry.pickupDay === "unknown" ?
        "unknown"
      : (dayBuckets.get(entry.pickupDay) ?? "later");
    const list = byBucket.get(bucket) ?? [];
    list.push(entry.row);
    byBucket.set(bucket, list);
  }

  const groups: ProducerOrderListGroupDto[] = [];
  for (const [bucket, orders] of byBucket.entries()) {
    const items = orders
      .map((row) => {
        const pickupStart = resolvePickupStartForOrder({
          pickupLocationSnapshot: row.pickupLocationSnapshot,
          batchEffectivePickupWindow: row.batch?.effectivePickupWindow,
        });
        return listItemFromRow(row, formatPickupLabelFromStart(pickupStart));
      })
      .sort((a, b) => a.pickupDateLabel.localeCompare(b.pickupDateLabel));

    groups.push({
      bucket,
      bucketLabel: bucketLabel(bucket),
      orders: items,
    });
  }

  return { groups: sortGroupsByBucket(groups), batchFilterHeader };
}

type PickupSnapshot = {
  label?: string | null;
  streetAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  effectivePickupWindow?: unknown;
};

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

export async function loadProducerOrderDetail(
  producerId: string,
  orderRef: string,
  now: Date = new Date(),
): Promise<ProducerOrderDetailDto | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderRef, producerId },
    include: {
      member: { select: { displayName: true, phoneE164: true, postalCode: true } },
      producer: { select: { displayName: true } },
      batch: {
        select: {
          id: true,
          mode: true,
          sourceOfferingBatchId: true,
          openAt: true,
          status: true,
          paused: true,
          closeAt: true,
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
      skillsWanted: {
        include: { skillWanted: { select: { skill: true } } },
      },
    },
  });

  const skillLabels = order ? skillLabelsFromOrder(order) : [];
  if (!order || (order.items.length === 0 && skillLabels.length === 0)) {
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
  const pickupStart = resolvePickupStartForOrder({
    pickupLocationSnapshot: order.pickupLocationSnapshot,
    batchEffectivePickupWindow: order.batch?.effectivePickupWindow,
  });
  const pickupEnd = pickupEndTs(windowSource);

  const confirmedTotalCents = order.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceCents,
    0,
  ) + (order.deliveryFeeCents ?? 0);
  const confirmedTotalLabel = formatPrice(confirmedTotalCents) ?? "$0.00";

  const requestedAt = order.requestedAt.toISOString();
  const readyAt = order.readyAt?.toISOString() ?? null;
  const pickedUpAt = order.pickedUpAt?.toISOString() ?? null;

  const canCancel = canMemberCancelOrder(order, order.batch, now);
  const canMarkPickedUp =
    canTransitionOrderToPickedUp(order.status) &&
    order.status === "ready";
  const canEditSettled = order.status === "picked_up";

  const batchUsState = order.batch?.pickupLocation.state ?? "IL";
  const batchLabel =
    order.batch ?
      formatProducerBatchGroupRowLabel(
        {
          mode: order.batch.mode,
          sourceOfferingBatchId: order.batch.sourceOfferingBatchId,
          effectivePickupWindow: order.batch.effectivePickupWindow,
          openAt: order.batch.openAt,
          pickupLocation: order.batch.pickupLocation,
        },
        batchUsState,
      )
    : null;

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
    confirmedTotalCents,
    confirmedTotalLabel,
    settledAmountCents: order.settledAmountCents,
    settledNotes: order.settledNotes,
    memberNote: order.memberNote,
    buyerFirstName: buyerFirstName(order.member.displayName),
    buyerPhoneE164: order.member.phoneE164,
    buyerPhoneDisplay: formatUsPhoneDisplay(order.member.phoneE164),
    buyerPostalCode: order.member.postalCode,
    pickup:
      order.fulfillmentMethod === "pickup" && streetAddress ?
        {
          dateLabel: formatPickupLabelFromStart(pickupStart),
          timeLabel: formatPickupTimeRange(pickupStart, pickupEnd),
          locationLabel:
            snapshot?.label ?? pickupLocation?.label ?? null,
          addressLine: formatPickupAddressLine({
            streetAddress,
            city,
            state,
            postalCode,
          }),
        }
      : null,
    delivery:
      order.fulfillmentMethod === "delivery" ?
        {
          zipLine: order.member.postalCode ?
            `DELIVERY to buyer in ZIP ${order.member.postalCode}. Arrange delivery details directly with the buyer.`
          : "DELIVERY order. Buyer ZIP not on file — arrange delivery directly with the buyer.",
        }
      : null,
    timeline: buildProducerOrderTimeline({
      status: order.status,
      requestedAt,
      readyAt,
      pickedUpAt,
      pickedUpSource: order.pickedUpSource,
    }),
    batchId: order.batchId,
    batchLabel,
    batchStatusLabel:
      order.batch ?
        producerBatchStatusLine(order.batch.status, order.batch.paused)
      : null,
    mtoOfferingBatchId: order.batch?.sourceOfferingBatchId ?? null,
    canMarkPickedUp,
    canEditSettled,
    canCancel,
    trustRating: buildOrderTrustRatingState({
      orderStatus: order.status,
      pickedUpAt: order.pickedUpAt,
      windowDays,
      now,
      viewerId: producerId,
      memberId: order.memberId,
      producerId: order.producerId,
      memberDisplayName: order.member.displayName,
      producerDisplayName: order.producer.displayName,
      ratings: order.trustRatings,
    }),
    skillLabels,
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