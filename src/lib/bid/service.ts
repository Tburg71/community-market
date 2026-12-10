import type { BidStatus } from "@prisma/client";

import {
  formatBidAmountLabels,
  resolveBidDisplayStatus,
} from "@/lib/activity/member-activity-display";
import { formatBidMoney } from "@/lib/bid/types";
import { resolveEffectiveProductDelivery } from "@/lib/delivery-config/inheritance";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { prisma } from "@/lib/db";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { evaluateDeliveryEligibilityWithFee } from "@/lib/member/delivery-eligibility";
import { formatSizeLine } from "@/lib/member/product-detail-service";

import { validateBidAmount } from "./amount-rules";
import { lockAuctionRowForUpdate } from "./auction-lock";
import { BidServiceError } from "./errors";
import { minimumBidCents } from "./minimum";
import type { MemberBidDetailDto } from "./member-bid-detail-types";
import { dispatchBidHighNotification } from "./notifications";
import type { PlaceBidBody } from "./validation";
import {
  BID_AUCTION_NOT_OPEN_MESSAGE,
  BID_ENDED_MESSAGE,
  BID_OWN_PRODUCT_MESSAGE,
} from "./types";

function buildCurrentHighDisplayLine(input: {
  currentHighCents: number | null;
  isHighBidder: boolean;
  auctionOpen: boolean;
  bidStatus: BidStatus;
}): string {
  if (input.currentHighCents == null) {
    return "No bids yet";
  }
  const amount = formatBidMoney(input.currentHighCents);
  if (
    input.auctionOpen &&
    input.bidStatus === "active"
  ) {
    return input.isHighBidder ? `${amount} (yours)` : `${amount} (outbid)`;
  }
  return amount;
}

async function loadBidIncrementCents(): Promise<number> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  return config?.auctionBidMinimumCents ?? 100;
}

type BatchContext = {
  producerId: string;
  product: {
    id: string;
    name: string;
    sizeValue: { toString(): string };
    sizeUnit: string;
    sizeUnitNote: string | null;
    producer: { displayName: string };
  };
  effectivePickupWindow: unknown;
};

async function loadBatchContext(batchId: string): Promise<BatchContext | null> {
  const row = await prisma.batch.findUnique({
    where: { id: batchId },
    select: {
      effectivePickupWindow: true,
      product: {
        select: {
          id: true,
          producerId: true,
          name: true,
          sizeValue: true,
          sizeUnit: true,
          sizeUnitNote: true,
          producer: { select: { displayName: true } },
        },
      },
    },
  });
  if (!row) {
    return null;
  }
  return {
    producerId: row.product.producerId,
    effectivePickupWindow: row.effectivePickupWindow,
    product: row.product,
  };
}

async function currentHighBidCents(
  tx: Parameters<typeof lockAuctionRowForUpdate>[0],
  auctionId: string,
): Promise<number | null> {
  const row = await tx.bid.findFirst({
    where: {
      auctionId,
      status: { in: ["active", "provisional"] },
    },
    orderBy: [{ amountCents: "desc" }, { placedAt: "asc" }],
    select: { amountCents: true },
  });
  return row?.amountCents ?? null;
}

export async function placeMemberBid(
  memberId: string,
  body: PlaceBidBody,
  now: Date = new Date(),
): Promise<MemberBidDetailDto> {
  const incrementCents = await loadBidIncrementCents();

  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockAuctionRowForUpdate(tx, body.auctionId);
    if (!locked) {
      throw new BidServiceError("Not found", 404);
    }

    if (locked.status !== "open") {
      throw new BidServiceError(BID_AUCTION_NOT_OPEN_MESSAGE, 409);
    }

    if (locked.ends_ts.getTime() <= now.getTime()) {
      throw new BidServiceError(BID_ENDED_MESSAGE, 409);
    }

    const batch = await loadBatchContext(locked.batch_id);
    if (!batch) {
      throw new BidServiceError("Not found", 404);
    }

    if (batch.producerId === memberId) {
      throw new BidServiceError(BID_OWN_PRODUCT_MESSAGE, 403);
    }

    const currentHighCents = await currentHighBidCents(tx, body.auctionId);
    validateBidAmount({
      amountCents: body.amountCents,
      currentHighCents,
      reserveCents: locked.reserve_cents,
      incrementCents,
    });

    await tx.bid.updateMany({
      where: {
        auctionId: body.auctionId,
        memberId,
        status: "active",
      },
      data: { status: "lost" },
    });

    const bid = await tx.bid.create({
      data: {
        auctionId: body.auctionId,
        memberId,
        amountCents: body.amountCents,
        status: "active",
      },
    });

    return {
      bidId: bid.id,
      batchId: locked.batch_id,
      auctionId: body.auctionId,
      amountCents: body.amountCents,
      producerId: batch.producerId,
    };
  });

  void dispatchBidHighNotification({
    auctionId: result.auctionId,
    batchId: result.batchId,
    amountCents: result.amountCents,
    producerId: result.producerId,
    memberId,
  }).catch((error) => {
    console.error("bid high notification failed", error);
  });

  const detail = await loadMemberBidDetail(memberId, result.bidId);
  if (!detail) {
    throw new BidServiceError("Could not load bid", 500);
  }
  return detail;
}

export async function loadMemberBidDetail(
  memberId: string,
  bidId: string,
): Promise<MemberBidDetailDto | null> {
  const incrementCents = await loadBidIncrementCents();

  const bid = await prisma.bid.findFirst({
    where: { id: bidId, memberId },
    include: {
      ordersWon: { select: { id: true }, take: 1 },
      auction: {
        include: {
          batch: {
            select: {
              effectivePickupWindow: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  sizeValue: true,
                  sizeUnit: true,
                  sizeUnitNote: true,
                  deliveryAvailable: true,
                  deliveryRadiusZipsOverride: true,
                  deliveryFeeCentsOverride: true,
                  producer: {
                    select: {
                      displayName: true,
                      producerDeliveryConfig: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!bid) {
    return null;
  }

  const highRow = await prisma.bid.findFirst({
    where: {
      auctionId: bid.auctionId,
      status: { in: ["active", "provisional"] },
    },
    orderBy: [{ amountCents: "desc" }, { placedAt: "asc" }],
    select: { id: true, amountCents: true },
  });

  const currentHighCents = highRow?.amountCents ?? null;
  const isHighBidder = highRow != null && highRow.id === bid.id;

  const labels = formatBidAmountLabels(bid.amountCents, currentHighCents);
  const product = bid.auction.batch.product;
  const pickupStart = pickupWindowStart(bid.auction.batch.effectivePickupWindow);

  const minimum = minimumBidCents({
    currentHighCents,
    reserveCents: bid.auction.reserveCents,
    incrementCents,
  });

  const auctionOpen =
    bid.auction.status === "open" &&
    bid.auction.endsAt.getTime() > Date.now();

  const statusLabel = resolveBidDisplayStatus({
    bidStatus: bid.status,
    auctionStatus: bid.auction.status,
    bidAmountCents: bid.amountCents,
    currentHighCents,
    isHighBidder,
  });

  const sizeLine = formatSizeLine(
    product.sizeValue.toString(),
    product.sizeUnit,
    product.sizeUnitNote,
  );
  const lotLine = pickupStart
    ? `${bid.auction.quantity} ${sizeLine} · Pickup ${new Intl.DateTimeFormat(
        "en-US",
        { weekday: "short", month: "short", day: "numeric" },
      ).format(pickupStart)}`
    : `${bid.auction.quantity} ${sizeLine} · Pickup TBD`;

  const member = await prisma.person.findUnique({
    where: { id: memberId },
    select: { postalCode: true },
  });
  const deliveryConfig = serializeDeliveryConfig(
    product.producer.producerDeliveryConfig,
  );
  const effective = resolveEffectiveProductDelivery(product, deliveryConfig);
  const deliveryEligibility = evaluateDeliveryEligibilityWithFee(
    effective,
    member?.postalCode,
  );
  const deliveryEligible = deliveryEligibility.kind === "eligible";

  const closedAt = bid.auction.closedAt;
  const confirmDeadlineAt =
    closedAt && bid.auction.status === "closed"
      ? new Date(
          closedAt.getTime() + bid.auction.confirmWindowHours * 3_600_000,
        ).toISOString()
      : null;

  const withinConfirmWindow =
    confirmDeadlineAt != null &&
    new Date(confirmDeadlineAt).getTime() > Date.now();

  const canConfirmWin =
    bid.status === "provisional" &&
    bid.auction.status === "closed" &&
    withinConfirmWindow &&
    bid.auction.winningBidId === bid.id;

  const orderRef = bid.ordersWon[0]?.id ?? null;
  const confirmTotalLabel = canConfirmWin
    ? `Confirm your win at ${formatBidMoney(bid.amountCents)}`
    : null;

  return {
    ref: bid.id,
    auctionId: bid.auction.id,
    productId: product.id,
    productName: product.name,
    producerName: product.producer.displayName,
    statusLabel,
    endsAt: bid.auction.endsAt.toISOString(),
    auctionStatus: bid.auction.status,
    confirmWindowHours: bid.auction.confirmWindowHours,
    yourBidCents: bid.amountCents,
    yourBidLabel: labels.bidAmountLabel,
    currentHighCents,
    currentHighDisplayLine: buildCurrentHighDisplayLine({
      currentHighCents,
      isHighBidder,
      auctionOpen,
      bidStatus: bid.status,
    }),
    lotLine,
    minimumBidCents: minimum,
    minimumBidLabel: `Minimum bid: ${formatBidMoney(minimum)}`,
    canRebid:
      auctionOpen &&
      bid.status === "active" &&
      !isHighBidder,
    showBidForm:
      auctionOpen &&
      bid.status === "active" &&
      !isHighBidder,
    isWinning: statusLabel === "Winning",
    bidStatus: bid.status,
    canConfirmWin,
    confirmDeadlineAt,
    deliveryEligible,
    orderRef,
    confirmTotalLabel,
  };
}