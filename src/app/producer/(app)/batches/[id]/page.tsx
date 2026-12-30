import Link from "next/link";
import { notFound } from "next/navigation";

import { BatchManagementActions } from "@/components/batch/batch-management-actions";
import { BatchStatusInline } from "@/components/batch/batch-status-inline";
import { isBatchPauseVisible } from "@/lib/batch/producer-status-label";
import { formatProducerBatchWhen } from "@/lib/batch/producer-datetime-format";
import {
  formatProducerBatchPickupDetailLine,
  formatProducerMtoOfferingAvailableLine,
  formatProducerMtoOfferingQuantityLine,
} from "@/lib/batch/producer-batch-display";
import { loadMtoOfferingDynamicCapacity } from "@/lib/batch/mto-eligible-pickup-dates-service";
import { resolveProducerBatchRetentionForDetail } from "@/lib/batch/producer-batch-order-scope";
import { isMtoOfferingBatch } from "@/lib/batch/mto-slice";
import { getProducerBatch } from "@/lib/batch/service";
import { producerBidUiAllowed } from "@/lib/batch/food-fulfillment-producer";
import { countWaitingQueueEntriesForProduct } from "@/lib/queue/producer-summary";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { prisma } from "@/lib/db";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
};

export default async function ProducerBatchDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { userId } = await requireProducerPage();
  const { id } = await params;
  const query = await searchParams;

  const batch = await getProducerBatch(userId, id);
  if (!batch) notFound();

  const usState = batch.pickupLocation?.state ?? "IL";
  const formatWhen = (date: Date | null) =>
    formatProducerBatchWhen(date, usState);
  const mtoOffering = isMtoOfferingBatch(batch);
  const mtoDynamicCapacity = mtoOffering
    ? await loadMtoOfferingDynamicCapacity(batch.id)
    : null;
  const mtoQuantityLine = formatProducerMtoOfferingQuantityLine(batch);

  const batchMetaPromise = prisma.batch.findUnique({
    where: { id },
    select: { archivedAt: true, _count: { select: { orders: true } } },
  });

  const [
    ,
    retention,
    openAuctionCount,
    bidCount,
    productRow,
    queueWaitingCount,
  ] = await Promise.all([
    batchMetaPromise,
    batchMetaPromise.then((row) =>
      resolveProducerBatchRetentionForDetail(prisma, {
        id: batch.id,
        mode: batch.mode,
        sourceOfferingBatchId: batch.sourceOfferingBatchId,
        status: batch.status,
        archivedAt: row?.archivedAt ?? null,
        directOrderCount: row?._count.orders ?? 0,
      }),
    ),
    prisma.auction.count({ where: { batchId: id, status: "open" } }),
    prisma.bid.count({
      where: {
        auction: { batchId: id, status: "open" },
        status: { in: ["active", "provisional"] },
      },
    }),
    prisma.product.findFirst({
      where: { id: batch.productId, producerId: userId },
      select: {
        grouping: true,
        channels: {
          where: { channel: "auction" },
          select: { enabled: true },
        },
      },
    }),
    countWaitingQueueEntriesForProduct(batch.productId),
  ]);

  const auctionChannelEnabled =
    productRow?.channels.some((row) => row.enabled) ?? false;
  const showBidSection =
    producerBidUiAllowed(productRow?.grouping ?? "food") &&
    batch.mode === "batch" &&
    auctionChannelEnabled;

  const { orderCount, activeOrderCount, canDelete, canArchive } = retention;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <div className="flex items-center gap-2">
        <Link
          href={`/producer/products/${batch.productId}`}
          className="text-sm font-semibold text-primary"
        >
          ← Product
        </Link>
      </div>

      {query.created === "1" ? (
        <p
          className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary"
          role="status"
        >
          Batch created.
        </p>
      ) : null}

      <div>
        <p className="text-sm text-neutral-600">
          {batch.product?.name ?? "Batch"}
        </p>
        <h1 className="text-lg font-semibold text-neutral-900">
          <BatchStatusInline status={batch.status} paused={batch.paused} />
        </h1>
        {isBatchPauseVisible(batch.status, batch.paused) ? (
          <p className="mt-1 text-sm text-neutral-600">
            Buyers cannot place new orders while this batch is paused. Lifecycle
            status stays {batch.status.replace("_", " ")}.
          </p>
        ) : null}
      </div>

      <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4 text-sm">
        <h2 className="font-semibold text-neutral-900">Batch details</h2>
        <p>
          Mode:{" "}
          {batch.mode === "batch" ? "Batch" : "Made to order"}
        </p>
        {mtoOffering ? (
          <>
            {mtoQuantityLine ? <p>{mtoQuantityLine}</p> : null}
            <p>
              Available:{" "}
              {formatProducerMtoOfferingAvailableLine(batch, mtoDynamicCapacity)}
            </p>
          </>
        ) : (
          <p>
            Quantity: {batch.productionQuantity ?? "—"} · Available:{" "}
            {formatProducerMtoOfferingAvailableLine(batch, null)}
          </p>
        )}
        <p>
          Ordering opens: {formatWhen(new Date(batch.openAt))}
        </p>
        <p>
          Ordering closes: {formatWhen(new Date(batch.closeAt))}
        </p>
        {!mtoOffering ? (
          <p>Ready (target): {formatWhen(new Date(batch.readyAt))}</p>
        ) : null}
        <p>Pickup: {formatProducerBatchPickupDetailLine(batch, usState)}</p>
        {batch.pickupLocation ? (
          <p className="text-neutral-600">
            {batch.pickupLocation.label ?? batch.pickupLocation.city},{" "}
            {batch.pickupLocation.postalCode}
          </p>
        ) : null}
      </section>

      {queueWaitingCount > 0 ? (
        <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4 text-sm">
          <h2 className="font-semibold text-neutral-900">Queue</h2>
          <p className="text-neutral-600">
            {queueWaitingCount} member
            {queueWaitingCount === 1 ? "" : "s"} waiting for the next batch
          </p>
          <Link
            href={`/producer/products/${batch.productId}/queue`}
            className="min-h-11 rounded-md border border-primary px-4 py-2 text-center text-sm font-semibold text-primary"
          >
            View queue
          </Link>
        </section>
      ) : null}

      {showBidSection ? (
        <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4 text-sm">
          <h2 className="font-semibold text-neutral-900">Bid</h2>
          {openAuctionCount > 0 ? (
            <p className="text-neutral-600">
              Bid live
              {bidCount > 0
                ? ` · ${bidCount} active offer${bidCount === 1 ? "" : "s"}`
                : ""}
            </p>
          ) : (
            <p className="text-neutral-600">No open bid on this batch.</p>
          )}
          <Link
            href={`/producer/batches/${batch.id}/auction`}
            className="min-h-11 rounded-md border border-primary px-4 py-2 text-center text-sm font-semibold text-primary"
          >
            {openAuctionCount > 0 ? "Manage bid" : "Create bid"}
          </Link>
        </section>
      ) : null}

      <BatchManagementActions
        batchId={batch.id}
        productId={batch.productId}
        status={batch.status}
        paused={batch.paused}
        closeAtIso={batch.closeAt}
        orderCount={orderCount}
        activeOrderCount={activeOrderCount}
        openAuctionCount={openAuctionCount}
        canDelete={canDelete}
        canArchive={canArchive}
      />
    </main>
  );
}