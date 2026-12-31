import Link from "next/link";
import { notFound } from "next/navigation";

import {
  ProducerProductBatchList,
  type ProducerProductBatchListItem,
} from "@/components/batch/producer-product-batch-list";
import { ProductDetailActions } from "@/components/product/product-detail-actions";
import { ProductDuplicateButton } from "@/components/product/product-duplicate-button";
import { formatProducerBatchGroupRowLabel } from "@/lib/batch/producer-batch-display";
import { formatProducerBatchWhen } from "@/lib/batch/producer-datetime-format";
import { producerVisibleBatchWhere } from "@/lib/batch/producer-batch-retention";
import { sortProductBatchListRows } from "@/lib/batch/producer-status-label";
import { foodBatchCreateCtaCopy } from "@/lib/batch/food-fulfillment-producer";
import { loadProducerCapacityUsage } from "@/lib/producer/capacity-limits";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { getProducerProduct } from "@/lib/product/service";
import { prisma } from "@/lib/db";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
};

function formatPrice(cents: number | null): string {
  if (cents == null) return "";
  return `$${(cents / 100).toFixed(2)}`;
}

export default async function ProducerProductDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { userId } = await requireProducerPage();
  const { id } = await params;
  const query = await searchParams;
  const [product, usage] = await Promise.all([
    getProducerProduct(userId, id),
    loadProducerCapacityUsage(userId),
  ]);
  if (!product) notFound();

  const [batchesRaw, batchGroups] = await Promise.all([
    prisma.batch.findMany({
      where: { productId: id, ...producerVisibleBatchWhere },
      orderBy: { openAt: "asc" },
      include: {
        pickupLocation: {
          select: {
            state: true,
            label: true,
            city: true,
            streetAddress: true,
          },
        },
      },
    }),
    prisma.batch.groupBy({
      by: ["creationEventId"],
      where: { productId: id, ...producerVisibleBatchWhere },
      _count: { _all: true },
    }),
  ]);

  const multiBatchGroups = batchGroups
    .filter((row) => row._count._all > 1)
    .sort((a, b) => b._count._all - a._count._all);

  const multiBatchEventIds = new Set(
    multiBatchGroups.map((group) => group.creationEventId),
  );

  const batches = sortProductBatchListRows(batchesRaw);
  const batchListItems: ProducerProductBatchListItem[] = batches.map(
    (batch) => {
      const usState = batch.pickupLocation?.state ?? "IL";
      return {
        id: batch.id,
        status: batch.status,
        paused: batch.paused,
        openAtLabel: formatProducerBatchWhen(batch.openAt, usState),
        closeAtLabel: formatProducerBatchWhen(batch.closeAt, usState),
        creationEventId: batch.creationEventId,
        isInMultiBatchGroup: multiBatchEventIds.has(batch.creationEventId),
        mode: batch.mode,
        sourceOfferingBatchId: batch.sourceOfferingBatchId,
        groupRowLabel: formatProducerBatchGroupRowLabel(
          {
            mode: batch.mode,
            sourceOfferingBatchId: batch.sourceOfferingBatchId,
            effectivePickupWindow: batch.effectivePickupWindow,
            openAt: batch.openAt,
            pickupLocation: batch.pickupLocation,
          },
          usState,
        ),
      };
    },
  );

  const foodWithKind =
    product.grouping === "food" && product.foodFulfillmentKind != null;
  const foodCta =
    foodWithKind && product.foodFulfillmentKind != null
      ? foodBatchCreateCtaCopy(product.foodFulfillmentKind)
      : null;

  const priceLine = [
    formatPrice(product.channels.buyNow.priceCents),
    product.channels.trade.enabled ? "Accept trade" : null,
    product.grouping === "livestock" && product.channels.auction.enabled
      ? "Bid enabled"
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/producer/products"
          className="text-sm font-semibold text-primary"
        >
          ← Products
        </Link>
        <div className="flex items-center gap-2">
          <ProductDuplicateButton productId={id} />
          <Link
            href={`/producer/products/${id}/edit`}
            className="min-h-11 inline-flex items-center text-sm font-semibold text-primary"
          >
            Edit
          </Link>
        </div>
      </div>

      {query.saved === "1" ? (
        <p
          className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary"
          role="status"
        >
          {product.status === "draft"
            ? "Draft saved. Publish when you're ready, then create a batch."
            : "Product saved. Create a batch to make it available."}
        </p>
      ) : null}

      {product.status === "draft" ? (
        <p
          className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-800"
          role="status"
        >
          This product is a draft. Members cannot see it until you publish. Create
          batches after publishing.
        </p>
      ) : null}

      {product.status === "paused" ? (
        <p
          className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950"
          role="status"
        >
          This product is paused. Buyers cannot place new orders until you unpause
          it.
        </p>
      ) : null}

      <MediaStrip media={product.media} />

      <div>
        <h1 className="text-xl font-semibold text-neutral-900">{product.name}</h1>
        <p className="text-sm text-neutral-600">
          {product.grouping === "food" ? "Food" : "Livestock"} ·{" "}
          {product.sizeValue} {product.sizeUnit}
        </p>
        <p className="mt-1 text-sm text-neutral-800">{priceLine}</p>
        {product.description ? (
          <p className="mt-2 text-sm text-neutral-700 whitespace-pre-wrap">
            {product.description}
          </p>
        ) : null}
      </div>

      {multiBatchGroups.length > 0 ? (
        <section className="flex flex-col gap-2 rounded-md border border-primary/25 bg-primary-tint/40 p-3">
          <h2 className="text-sm font-semibold text-neutral-900">Batch groups</h2>
          <p className="text-sm text-neutral-600">
            Week and multi-day creates are managed together — cancel all, or open
            one batch at a time below.
          </p>
          <ul className="flex flex-col gap-2">
            {multiBatchGroups.map((group) => (
              <li key={group.creationEventId}>
                <Link
                  href={`/producer/batches/group/${group.creationEventId}`}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-primary/30 bg-white px-3 py-2 text-sm font-semibold text-primary"
                >
                  <span>Manage batch group</span>
                  <span className="font-medium text-neutral-700">
                    {group._count._all} batches
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-900">Batches</h2>
        <ProducerProductBatchList
          batches={batchListItems}
          showFoodListingBadges={product.grouping === "food"}
        />
        {product.status === "active" ? (
          foodCta ? (
            <>
              <Link
                href={foodCta.primaryHref(id)}
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
              >
                {foodCta.primaryLabel}
              </Link>
              <Link
                href={`/producer/batches/new?productId=${id}&advanced=1`}
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-900"
              >
                Other listing options…
              </Link>
            </>
          ) : (
            <>
              <Link
                href={`/producer/batches/new?productId=${id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
              >
                Create batch
              </Link>
              <Link
                href={`/producer/batches/new-week?productId=${id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-900"
              >
                Create batches for the week
              </Link>
            </>
          )
        ) : (
          <p className="text-sm text-neutral-600">
            Publish this product to create batches.
          </p>
        )}
      </section>

      <ProductDetailActions
        productId={product.id}
        status={product.status}
        canDelete={product.activeBatchCount === 0}
        publishSnapshot={{
          priceCents: product.channels.buyNow.priceCents,
          acceptTrade: product.channels.trade.enabled,
          auctionEnabled: product.channels.auction.enabled,
          sizeUnit: product.sizeUnit,
          sizeUnitNote: product.sizeUnitNote,
        }}
        capacity={{
          atActiveCap: usage.atActiveCap,
          activeCount: usage.activeCount,
          activeLimit: usage.activeLimit,
        }}
      />
    </main>
  );
}

function MediaStrip({
  media,
}: {
  media: Array<{ kind: string; url: string; posterUrl: string | null }>;
}) {
  if (media.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center rounded-md bg-neutral-100 text-sm text-neutral-500">
        No photos yet
      </div>
    );
  }
  return (
    <div className="flex gap-2 overflow-x-auto">
      {media.map((item) =>
        item.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={item.url}
            src={item.url}
            alt=""
            className="h-28 w-28 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div
            key={item.url}
            className="flex h-28 w-28 shrink-0 items-center justify-center rounded-md bg-neutral-900 text-xs text-white"
          >
            Video
          </div>
        ),
      )}
    </div>
  );
}