import { notFound } from "next/navigation";

import { BidManagementView } from "@/components/producer/bid-management-view";
import { isBatchEligibleForAuctionStockReserve } from "@/lib/batch/order-acceptance";
import { formatProducerBatchWhen } from "@/lib/batch/producer-datetime-format";
import { getProducerBatch } from "@/lib/batch/service";
import { getProducerAuctionForBatch } from "@/lib/auction/service";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { producerBidUiAllowed } from "@/lib/batch/food-fulfillment-producer";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { prisma } from "@/lib/db";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ProducerBatchBidPage({ params }: PageProps) {
  const { userId } = await requireProducerPage();
  const { id: batchId } = await params;

  const batch = await getProducerBatch(userId, batchId);
  if (!batch) notFound();

  const [auction, product, openAuctionCount] = await Promise.all([
    getProducerAuctionForBatch(userId, batchId),
    prisma.product.findFirst({
      where: { id: batch.productId, producerId: userId },
      select: {
        grouping: true,
        channels: { select: { channel: true, enabled: true } },
      },
    }),
    prisma.auction.count({ where: { batchId, status: "open" } }),
  ]);

  if (!product || !producerBidUiAllowed(product.grouping)) {
    notFound();
  }

  const auctionEnabled =
    product.channels.some((c) => c.channel === "auction" && c.enabled) ?? false;

  const usState = batch.pickupLocation?.state ?? "IL";
  const pickupStart = pickupWindowStart(batch.effectivePickupWindow);
  const batchWhenLabel = formatProducerBatchWhen(pickupStart, usState);

  const auctionStockEligible = isBatchEligibleForAuctionStockReserve({
    status: batch.status,
    paused: batch.paused,
    closeAt: new Date(batch.closeAt),
  });

  const canCreate =
    batch.mode === "batch" &&
    auctionEnabled &&
    openAuctionCount === 0 &&
    auctionStockEligible &&
    (batch.availableQuantity ?? 0) > 0;

  return (
    <BidManagementView
      batchId={batchId}
      productName={batch.product?.name ?? "Product"}
      batchWhenLabel={batchWhenLabel}
      availableQuantity={batch.availableQuantity}
      batchCloseAtIso={batch.closeAt}
      usState={usState}
      auction={auction}
      canCreate={canCreate}
    />
  );
}