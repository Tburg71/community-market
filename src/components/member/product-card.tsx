import Image from "next/image";
import Link from "next/link";

import { ProducerLine } from "@/components/member/producer-line";
import { groupingLabel } from "@/lib/member/browse-client";
import type { BrowseCatalogItem } from "@/lib/member/browse-catalog";
import { formatSizeLine } from "@/lib/member/product-detail-service";

function formatPrice(priceCents: number | null): string {
  if (priceCents === null) return "Trade";
  return `$${(priceCents / 100).toFixed(2)}`;
}

export function ProductCard({
  product,
  showGrouping,
}: {
  product: BrowseCatalogItem;
  showGrouping: boolean;
}) {
  const size = formatSizeLine(
    product.sizeValue,
    product.sizeUnit,
    product.sizeUnitNote,
  );

  return (
    <article className="flex gap-3 rounded-md border border-neutral-200 bg-white p-3 shadow-[var(--shadow-card)]">
      <Link
        href={`/p/${product.id}`}
        className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-neutral-100"
      >
        {product.thumbnailUrl ? (
          <Image
            src={product.thumbnailUrl}
            alt={product.name}
            fill
            className="object-cover"
            sizes="80px"
            unoptimized
          />
        ) : (
          <span className="flex h-full items-center justify-center text-xs text-neutral-500">
            No photo
          </span>
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {showGrouping ? (
          <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
            {groupingLabel(product.grouping)}
          </span>
        ) : null}
        <Link href={`/p/${product.id}`}>
          <h2 className="truncate text-base font-semibold text-neutral-900">
            {product.name}
          </h2>
        </Link>
        <ProducerLine
          displayName={product.producer.displayName}
          trustBadgeTier={product.producer.trustBadgeTier}
          logoUrl={product.producer.logoUrl}
          profileSlug={product.producer.slug}
        />
        <Link href={`/p/${product.id}`} className="flex flex-col gap-1">
          <p className="text-sm text-neutral-700">
            {size} · {formatPrice(product.priceCents)}
          </p>
          <p className="text-sm font-medium text-primary">
            {product.availability.label}
            {product.openBatchCount > 1
              ? ` · ${product.openBatchCount} dates`
              : ""}
          </p>
          <p className="text-sm text-neutral-700">{product.delivery.shortLabel}</p>
        </Link>
      </div>
    </article>
  );
}