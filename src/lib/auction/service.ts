import { prisma } from "@/lib/db";
import { BATCH_SOLD_OUT_MESSAGE } from "@/lib/batch/types";
import {
  BatchStockError,
  releaseBatchStock,
  reserveBatchStockForAuctionOpen,
} from "@/lib/batch/stock-reservation";

import { AuctionServiceError } from "./errors";
import { dispatchBidCancelledNotification } from "./notifications";
import {
  serializeProducerAuctionWithBids,
  type SerializedProducerAuction,
} from "./serialize";

const producerBidSelect = {
  id: true,
  amountCents: true,
  placedAt: true,
  status: true,
  memberId: true,
  member: { select: { displayName: true } },
} as const;
import {
  BID_CANCEL_CLOSED_MESSAGE,
  BID_CHANNEL_DISABLED_MESSAGE,
  BID_EXISTING_OPEN_MESSAGE,
  BID_INSUFFICIENT_STOCK_MESSAGE,
  BID_MADE_TO_ORDER_MESSAGE,
  BID_PATCH_IMMUTABLE_MESSAGE,
  BID_QUANTITY_STOCK_MESSAGE,
} from "./types";
import type { CreateAuctionBody, PatchAuctionBody } from "./validation";
import {
  validateConfirmWindowHours,
  validateEndsBeforeBatchClose,
} from "./validation";

async function loadConfirmWindowBounds(): Promise<{
  minHours: number;
  maxHours: number;
}> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  return {
    minHours: config?.auctionMinConfirmWindowHours ?? 1,
    maxHours: config?.auctionConfirmWindowHoursDefault ?? 24,
  };
}

type ProducerBatchContext = {
  id: string;
  mode: "batch" | "made_to_order";
  closeAt: Date;
  product: {
    id: string;
    name: string;
    channels: { channel: string; enabled: boolean }[];
  };
  pickupLocation: { state: string } | null;
};

async function loadProducerBatchForAuction(
  producerId: string,
  batchId: string,
): Promise<ProducerBatchContext | null> {
  return prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    select: {
      id: true,
      mode: true,
      closeAt: true,
      product: {
        select: {
          id: true,
          name: true,
          channels: { select: { channel: true, enabled: true } },
        },
      },
      pickupLocation: { select: { state: true } },
    },
  });
}

function assertAuctionChannel(batch: ProducerBatchContext): void {
  const enabled = batch.product.channels.some(
    (row) => row.channel === "auction" && row.enabled,
  );
  if (!enabled) {
    throw new AuctionServiceError(BID_CHANNEL_DISABLED_MESSAGE, 422);
  }
}

function assertBatchMode(batch: ProducerBatchContext): void {
  if (batch.mode !== "batch") {
    throw new AuctionServiceError(BID_MADE_TO_ORDER_MESSAGE, 422);
  }
}

export async function createProducerAuction(
  producerId: string,
  body: CreateAuctionBody,
  now: Date = new Date(),
): Promise<SerializedProducerAuction> {
  const batch = await loadProducerBatchForAuction(producerId, body.batchId);
  if (!batch) {
    throw new AuctionServiceError("Not found", 404);
  }

  assertAuctionChannel(batch);
  assertBatchMode(batch);

  if (body.quantity < 1) {
    throw new AuctionServiceError("Quantity must be at least 1", 422);
  }

  const endsAt = new Date(body.endsAt);
  if (Number.isNaN(endsAt.getTime())) {
    throw new AuctionServiceError("Invalid end time.", 422);
  }
  if (endsAt.getTime() <= now.getTime()) {
    throw new AuctionServiceError("Bid end time must be in the future.", 422);
  }

  const bounds = await loadConfirmWindowBounds();
  const confirmWindowHours = body.confirmWindowHours ?? bounds.maxHours;
  const windowError = validateConfirmWindowHours(
    confirmWindowHours,
    bounds.minHours,
    bounds.maxHours,
  );
  if (windowError) {
    throw new AuctionServiceError(windowError, 422, {
      confirmWindowHours: windowError,
    });
  }

  const timingError = validateEndsBeforeBatchClose({
    endsAt,
    confirmWindowHours,
    batchCloseAt: batch.closeAt,
  });
  if (timingError) {
    throw new AuctionServiceError(timingError, 422);
  }

  const reserveCents = body.reserveCents ?? null;

  try {
    const auction = await prisma.$transaction(async (tx) => {
      const existingOpen = await tx.auction.findFirst({
        where: { batchId: body.batchId, status: "open" },
        select: { id: true },
      });
      if (existingOpen) {
        throw new AuctionServiceError(BID_EXISTING_OPEN_MESSAGE, 409);
      }

      const batchRow = await tx.batch.findUnique({
        where: { id: body.batchId },
        select: { mode: true, availableQuantity: true },
      });
      if (!batchRow) {
        throw new AuctionServiceError("Batch not found", 404);
      }
      if (batchRow.mode !== "batch") {
        throw new AuctionServiceError(BID_MADE_TO_ORDER_MESSAGE, 422);
      }

      const available = batchRow.availableQuantity ?? 0;
      if (body.quantity > available) {
        throw new AuctionServiceError(
          BID_QUANTITY_STOCK_MESSAGE(available),
          422,
        );
      }

      try {
        await reserveBatchStockForAuctionOpen(tx, {
          batchId: body.batchId,
          quantity: body.quantity,
          now,
        });
      } catch (error) {
        if (error instanceof BatchStockError) {
          if (error.message === BATCH_SOLD_OUT_MESSAGE) {
            throw new AuctionServiceError(BID_INSUFFICIENT_STOCK_MESSAGE, 422);
          }
          const status = error.status === 409 ? 422 : error.status;
          throw new AuctionServiceError(error.message, status);
        }
        throw error;
      }

      return tx.auction.create({
        data: {
          batchId: body.batchId,
          quantity: body.quantity,
          reserveCents,
          startsAt: now,
          endsAt,
          confirmWindowHours,
          status: "open",
        },
      });
    });

    return serializeProducerAuctionWithBids(auction, []);
  } catch (error) {
    if (error instanceof AuctionServiceError) {
      throw error;
    }
    throw error;
  }
}

export async function patchProducerAuction(
  producerId: string,
  auctionId: string,
  body: PatchAuctionBody,
  now: Date = new Date(),
): Promise<SerializedProducerAuction> {
  const existing = await prisma.auction.findFirst({
    where: {
      id: auctionId,
      batch: { product: { producerId } },
    },
    include: {
      bids: {
        select: producerBidSelect,
      },
      batch: {
        select: {
          closeAt: true,
          mode: true,
          product: {
            select: {
              channels: { select: { channel: true, enabled: true } },
            },
          },
        },
      },
    },
  });

  if (!existing) {
    throw new AuctionServiceError("Not found", 404);
  }

  if (existing.status !== "open") {
    throw new AuctionServiceError(BID_PATCH_IMMUTABLE_MESSAGE, 422);
  }
  if (existing.endsAt.getTime() <= now.getTime()) {
    throw new AuctionServiceError(BID_PATCH_IMMUTABLE_MESSAGE, 422);
  }

  const endsAt = body.endsAt ? new Date(body.endsAt) : existing.endsAt;
  if (Number.isNaN(endsAt.getTime())) {
    throw new AuctionServiceError("Invalid end time.", 422);
  }

  const bounds = await loadConfirmWindowBounds();
  const confirmWindowHours =
    body.confirmWindowHours ?? existing.confirmWindowHours;

  const windowError = validateConfirmWindowHours(
    confirmWindowHours,
    bounds.minHours,
    bounds.maxHours,
  );
  if (windowError) {
    throw new AuctionServiceError(windowError, 422);
  }

  const timingError = validateEndsBeforeBatchClose({
    endsAt,
    confirmWindowHours,
    batchCloseAt: existing.batch.closeAt,
  });
  if (timingError) {
    throw new AuctionServiceError(timingError, 422);
  }

  if (body.reserveCents != null && body.reserveCents < 0) {
    throw new AuctionServiceError("Reserve must be zero or greater", 422);
  }

  const updated = await prisma.auction.update({
    where: { id: auctionId },
    data: {
      endsAt: body.endsAt ? endsAt : undefined,
      confirmWindowHours: body.confirmWindowHours,
      reserveCents:
        body.reserveCents !== undefined ? body.reserveCents : undefined,
    },
  });

  return serializeProducerAuctionWithBids(updated, existing.bids);
}

export async function cancelProducerAuction(
  producerId: string,
  auctionId: string,
  reason: string,
  now: Date = new Date(),
): Promise<SerializedProducerAuction> {
  const existing = await prisma.auction.findFirst({
    where: {
      id: auctionId,
      batch: { product: { producerId } },
    },
    include: {
      bids: {
        select: producerBidSelect,
      },
    },
  });

  if (!existing) {
    throw new AuctionServiceError("Not found", 404);
  }

  if (existing.status !== "open") {
    throw new AuctionServiceError(BID_CANCEL_CLOSED_MESSAGE, 422);
  }
  if (existing.endsAt.getTime() <= now.getTime()) {
    throw new AuctionServiceError(BID_CANCEL_CLOSED_MESSAGE, 422);
  }

  const cancelRecipients = existing.bids
    .filter((row) => row.status === "active" || row.status === "provisional")
    .map((row) => ({ memberId: row.memberId, bidId: row.id }));

  const { auction, bidsLost } = await prisma.$transaction(async (tx) => {
    const current = await tx.auction.findFirst({
      where: { id: auctionId, status: "open" },
      select: { id: true, batchId: true, quantity: true, endsAt: true },
    });
    if (!current || current.endsAt.getTime() <= now.getTime()) {
      throw new AuctionServiceError(BID_CANCEL_CLOSED_MESSAGE, 422);
    }

    const bidUpdate = await tx.bid.updateMany({
      where: {
        auctionId,
        status: { in: ["active", "provisional"] },
      },
      data: { status: "lost" },
    });

    const updated = await tx.auction.update({
      where: { id: auctionId },
      data: { status: "cancelled", closedAt: now },
    });

    await releaseBatchStock(tx, current.batchId, current.quantity);

    return { auction: updated, bidsLost: bidUpdate.count };
  });

  void dispatchBidCancelledNotification({
    auctionId,
    batchId: existing.batchId,
    reason,
    bidsLost,
    recipients: cancelRecipients,
  }).catch((error) => {
    console.error("bid cancel notification failed", error);
  });

  return serializeProducerAuctionWithBids(auction, existing.bids);
}

export async function getProducerAuctionForBatch(
  producerId: string,
  batchId: string,
): Promise<SerializedProducerAuction | null> {
  const batch = await loadProducerBatchForAuction(producerId, batchId);
  if (!batch) return null;

  const auction = await prisma.auction.findFirst({
    where: { batchId },
    orderBy: { createdAt: "desc" },
    include: {
      bids: {
        select: producerBidSelect,
        orderBy: [{ amountCents: "desc" }, { placedAt: "desc" }],
      },
    },
  });

  if (!auction) return null;
  return serializeProducerAuctionWithBids(auction, auction.bids);
}