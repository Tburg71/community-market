import { prisma } from "@/lib/db";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { formatSizeLine } from "@/lib/member/product-detail-service";
import { formatOrderDisplayRef } from "@/lib/order/order-member-display";

import {
  formatActivityOrderPickupLine,
  formatBidAmountLabels,
  formatOrderDetailLine,
  formatQueueTargetDateLabel,
  isActiveBidRow,
  isActiveOrderStatus,
  isActiveQueueStatus,
  isPastBidRow,
  isPastOrderStatus,
  isPastQueueStatus,
  orderStatusBadgeLabel,
  queueStatusBadgeLabel,
  resolveBidDisplayStatus,
} from "./member-activity-display";
import type {
  ActivityBidRow,
  ActivityOrderRow,
  ActivityQueueRow,
  MemberActivityDto,
} from "./member-activity-types";

function sortBySortAtDesc<T extends { sortAt: string }>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) => new Date(b.sortAt).getTime() - new Date(a.sortAt).getTime(),
  );
}

export async function loadMemberActivity(
  memberId: string,
): Promise<MemberActivityDto> {
  const [orders, bids, queueEntries, bidHighs] = await Promise.all([
    prisma.order.findMany({
      where: { memberId },
      include: {
        producer: { select: { displayName: true } },
        batch: { select: { effectivePickupWindow: true } },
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
          orderBy: { id: "asc" },
        },
      },
    }),
    prisma.bid.findMany({
      where: { memberId },
      include: {
        auction: {
          select: {
            id: true,
            status: true,
            winningBidId: true,
            batch: {
              select: {
                effectivePickupWindow: true,
                product: {
                  select: {
                    name: true,
                    producer: { select: { displayName: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.queueEntry.findMany({
      where: { memberId },
      include: {
        product: {
          select: {
            name: true,
            producer: { select: { displayName: true } },
          },
        },
        batch: { select: { effectivePickupWindow: true } },
      },
    }),
    prisma.bid.groupBy({
      by: ["auctionId"],
      _max: { amountCents: true },
      where: { status: { in: ["active", "provisional"] } },
    }),
  ]);

  const highByAuction = new Map(
    bidHighs.map((row) => [row.auctionId, row._max.amountCents]),
  );

  const orderRows: ActivityOrderRow[] = orders.map((order) => {
    const pickupStart = order.batch
      ? pickupWindowStart(order.batch.effectivePickupWindow)
      : null;
    const productTitle =
      order.items[0]?.product.name ??
      (order.items.length > 1 ? `${order.items.length} items` : "Order");
    const itemLines = order.items.map((item) => ({
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      sizeLine: formatSizeLine(
        item.product.sizeValue.toString(),
        item.product.sizeUnit,
        item.product.sizeUnitNote,
      ),
    }));

    return {
      id: order.id,
      displayRef: formatOrderDisplayRef(order.id),
      productTitle,
      producerName: order.producer.displayName,
      detailLine: formatOrderDetailLine(itemLines),
      pickupLine: formatActivityOrderPickupLine(
        order.status,
        pickupStart,
        order.pickedUpAt,
      ),
      status: order.status,
      statusLabel: orderStatusBadgeLabel(order.status),
      href: `/order/${order.id}`,
      sortAt: order.requestedAt.toISOString(),
    };
  });

  const bidsActive: ActivityBidRow[] = [];
  const bidsPast: ActivityBidRow[] = [];

  for (const bid of bids) {
    const auction = bid.auction;
    const product = auction.batch.product;
    const pickupStart = pickupWindowStart(auction.batch.effectivePickupWindow);
    const currentHighCents = highByAuction.get(bid.auctionId) ?? null;
    const isHighBidder =
      auction.winningBidId === bid.id ||
      (currentHighCents !== null && bid.amountCents >= currentHighCents);

    const labels = formatBidAmountLabels(bid.amountCents, currentHighCents);

    const row: ActivityBidRow = {
      id: bid.id,
      productTitle: product.name,
      producerName: product.producer.displayName,
      bidAmountLabel: labels.bidAmountLabel,
      currentHighLabel: labels.currentHighLabel,
      statusLabel: resolveBidDisplayStatus({
        bidStatus: bid.status,
        auctionStatus: auction.status,
        bidAmountCents: bid.amountCents,
        currentHighCents,
        isHighBidder,
      }),
      pickupLine: pickupStart
        ? `Pickup ${new Intl.DateTimeFormat("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          }).format(pickupStart)}`
        : "Pickup TBD",
      href: `/bid/${bid.id}`,
      sortAt: bid.placedAt.toISOString(),
    };

    if (
      isActiveBidRow({
        bidStatus: bid.status,
        auctionStatus: auction.status,
      })
    ) {
      bidsActive.push(row);
    }
    if (
      isPastBidRow({
        bidStatus: bid.status,
        auctionStatus: auction.status,
      })
    ) {
      bidsPast.push(row);
    }
  }

  const queueActive: ActivityQueueRow[] = [];
  const queuePast: ActivityQueueRow[] = [];

  for (const entry of queueEntries) {
    const pickupStart = entry.batch
      ? pickupWindowStart(entry.batch.effectivePickupWindow)
      : null;

    const row: ActivityQueueRow = {
      id: entry.id,
      productTitle: entry.product.name,
      producerName: entry.product.producer.displayName,
      position: entry.position,
      targetDateLabel: formatQueueTargetDateLabel(
        entry.targetDate,
        pickupStart,
      ),
      statusLabel: queueStatusBadgeLabel(entry.status),
      href: `/queue/${entry.id}`,
      sortAt: entry.joinedAt.toISOString(),
    };

    if (isActiveQueueStatus(entry.status)) {
      queueActive.push(row);
    }
    if (isPastQueueStatus(entry.status)) {
      queuePast.push(row);
    }
  }

  return {
    orders: {
      active: sortBySortAtDesc(
        orderRows.filter((row) => isActiveOrderStatus(row.status)),
      ),
      past: sortBySortAtDesc(
        orderRows.filter((row) => isPastOrderStatus(row.status)),
      ),
    },
    bids: {
      active: sortBySortAtDesc(bidsActive),
      past: sortBySortAtDesc(bidsPast),
    },
    queue: {
      active: sortBySortAtDesc(queueActive),
      past: sortBySortAtDesc(queuePast),
    },
  };
}