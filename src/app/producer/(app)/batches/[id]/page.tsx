import Link from "next/link";
import { notFound } from "next/navigation";

import { BatchManagementActions } from "@/components/batch/batch-management-actions";
import { BatchStatusInline } from "@/components/batch/batch-status-inline";
import {
  canArchiveProducerBatch,
  canDeleteProducerBatch,
} from "@/lib/batch/producer-batch-retention";
import { isBatchPauseVisible } from "@/lib/batch/producer-status-label";
import { formatProducerBatchWhen } from "@/lib/batch/producer-datetime-format";
import { getProducerBatch } from "@/lib/batch/service";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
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

  const pickupStart = pickupWindowStart(batch.effectivePickupWindow);
  const usState = batch.pickupLocation?.state ?? "IL";
  const formatWhen = (date: Date | null) =>
    formatProducerBatchWhen(date, usState);

  const [orderCount, activeOrderCount, openAuctionCount, archivedRow] =
    await Promise.all([
    prisma.order.count({ where: { batchId: id } }),
    prisma.order.count({
      where: { batchId: id, status: { in: ["ordered", "ready"] } },
    }),
    prisma.auction.count({ where: { batchId: id, status: "open" } }),
    prisma.batch.findUnique({
      where: { id },
      select: { archivedAt: true },
    }),
  ]);

  const retentionInput = {
    status: batch.status,
    orderCount,
    archivedAt: archivedRow?.archivedAt ?? null,
  };
  const canDelete = canDeleteProducerBatch(retentionInput);
  const canArchive = canArchiveProducerBatch(retentionInput);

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
        <p>
          Quantity: {batch.productionQuantity ?? "—"} · Available:{" "}
          {batch.availableQuantity == null
            ? "Unlimited"
            : batch.availableQuantity}
        </p>
        <p>
          Ordering opens: {formatWhen(new Date(batch.openAt))}
        </p>
        <p>
          Ordering closes: {formatWhen(new Date(batch.closeAt))}
        </p>
        <p>Ready (target): {formatWhen(new Date(batch.readyAt))}</p>
        <p>Pickup: {formatWhen(pickupStart)}</p>
        {batch.pickupLocation ? (
          <p className="text-neutral-600">
            {batch.pickupLocation.label ?? batch.pickupLocation.city},{" "}
            {batch.pickupLocation.postalCode}
          </p>
        ) : null}
      </section>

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