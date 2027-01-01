import Link from "next/link";
import { notFound } from "next/navigation";

import { BatchGroupActions } from "@/components/batch/batch-group-actions";
import { BatchStatusInline } from "@/components/batch/batch-status-inline";
import { formatProducerBatchGroupRowLabel } from "@/lib/batch/producer-batch-display";
import { getProducerBatchGroup } from "@/lib/batch/service";
import {
  countArchivableProducerBatches,
  countDeletableProducerBatches,
} from "@/lib/batch/producer-batch-retention";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { prisma } from "@/lib/db";

type PageProps = {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ created?: string }>;
};

export default async function BatchGroupPage({ params, searchParams }: PageProps) {
  const { userId } = await requireProducerPage();
  const { eventId } = await params;
  const query = await searchParams;

  const group = await getProducerBatchGroup(userId, eventId);
  if (!group) notFound();

  const batchIds = group.batches.map((batch) => batch.id);
  const cancellableBatchCount = group.batches.filter((batch) =>
    ["scheduled", "open", "closed", "ready"].includes(batch.status),
  ).length;
  const activeOrderCount = await prisma.order.count({
    where: {
      batchId: { in: batchIds },
      status: { in: ["ordered", "ready"] },
    },
  });

  const retentionInputs = group.batches.map((batch) => ({
    status: batch.status,
    orderCount: batch.orderCount,
    archivedAt: null,
  }));
  const deletableBatchCount = countDeletableProducerBatches(retentionInputs);
  const archivableBatchCount = countArchivableProducerBatches(retentionInputs);

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <div className="flex items-center gap-2">
        <Link
          href={`/producer/products/${group.product.id}`}
          className="text-sm font-semibold text-primary"
        >
          ← Product
        </Link>
      </div>

      {query.created ? (
        <p
          className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary"
          role="status"
        >
          {query.created} batch{query.created === "1" ? "" : "es"} created.
        </p>
      ) : null}

      <div>
        <p className="text-sm text-neutral-600">{group.product.name}</p>
        <h1 className="text-lg font-semibold text-neutral-900">
          {group.dateRangeLabel}
        </h1>
        {group.capacityPool?.productionQuantity != null ? (
          <p className="text-sm font-medium text-neutral-800">
            {group.capacityPool.memberPicksHandoffDate
              ? "On hand"
              : "Shared pool"}
            : {group.capacityPool.availableQuantity ?? 0} /{" "}
            {group.capacityPool.productionQuantity} remaining
            {group.capacityPool.memberPicksHandoffDate
              ? " — members choose pickup day at checkout"
              : null}
          </p>
        ) : null}
        <p className="text-sm text-neutral-600">
          {group.batches.length} batches · created{" "}
          {new Intl.DateTimeFormat("en-US", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }).format(new Date(group.createdAt))}
        </p>
      </div>

      <section className="flex flex-col gap-3 rounded-md border border-neutral-200 bg-white p-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">Group actions</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Cancel, delete, or archive every batch in this group at once when each
            batch qualifies. Tap a batch below to manage a single day.
          </p>
        </div>
        <BatchGroupActions
          creationEventId={group.creationEventId}
          productId={group.product.id}
          cancellableBatchCount={cancellableBatchCount}
          deletableBatchCount={deletableBatchCount}
          archivableBatchCount={archivableBatchCount}
          activeOrderCount={activeOrderCount}
          totalBatchCount={group.batches.length}
          totalOrderCount={group.totalOrders}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-900">Batches</h2>
        <ul className="flex flex-col gap-2">
          {group.batches.map((batch) => (
            <li key={batch.id}>
              <Link
                href={`/producer/batches/${batch.id}`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-neutral-200 bg-white px-3 py-2"
              >
                <span className="text-sm font-medium text-neutral-900">
                  {formatProducerBatchGroupRowLabel(
                    {
                      ...batch,
                      openAt: batch.openAt,
                      pickupLocation: batch.pickupLocation,
                    },
                    batch.pickupLocation?.state ?? "IL",
                  )}
                </span>
                <span className="text-sm text-neutral-600">
                  <BatchStatusInline status={batch.status} paused={batch.paused} />
                  <span className="ml-1">
                    · {batch.orderCount} order
                    {batch.orderCount === 1 ? "" : "s"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-800">
        <p className="font-semibold">Total</p>
        <p>
          {group.totalOrders} order{group.totalOrders === 1 ? "" : "s"} across{" "}
          {group.batches.length} batches
        </p>
      </section>

    </main>
  );
}