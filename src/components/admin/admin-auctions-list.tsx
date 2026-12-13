"use client";

import {
  AdminLoadMoreFooter,
  formatAdminLoadMoreCountHint,
} from "@/components/admin/admin-load-more";
import { useAdminCursorList } from "@/components/admin/use-admin-cursor-list";
import type { AdminAuctionListRow } from "@/lib/admin/override/queries";

type AuctionRowWire = Omit<AdminAuctionListRow, "endsAt"> & { endsAt: string };

function deserializeAuction(row: AuctionRowWire): AdminAuctionListRow {
  return { ...row, endsAt: new Date(row.endsAt) };
}

export function AdminAuctionsList({
  initialAuctions,
  initialNextCursor,
  totalCount,
}: {
  initialAuctions: AdminAuctionListRow[];
  initialNextCursor: string | null;
  totalCount: number;
}) {
  const { items, nextCursor, totalCount: total, loadingMore, loadMoreError, loadMore } =
    useAdminCursorList<AdminAuctionListRow, AuctionRowWire>({
      listKey: "auctions",
      initialItems: initialAuctions,
      initialNextCursor,
      initialTotalCount: totalCount,
      resetKey: "auctions",
      buildUrl: (cursor) =>
        `/api/admin/auctions?${new URLSearchParams({ cursor }).toString()}`,
      deserialize: deserializeAuction,
      errorMessage: "Could not load more auctions. Try again.",
    });

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No auctions yet.
      </p>
    );
  }

  const countHint = formatAdminLoadMoreCountHint(
    items.length,
    total,
    "auction",
  );

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {items.map((auction) => (
          <li
            key={auction.id}
            className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
          >
            <p className="font-semibold text-neutral-900">
              {auction.productName} · {auction.producerName}
            </p>
            <p className="text-sm text-neutral-700">
              {auction.bidCount} bids
              {auction.currentHighCents != null ?
                ` · high $${(auction.currentHighCents / 100).toFixed(2)}`
              : ""}{" "}
              · qty {auction.quantity}
            </p>
            <p className="mt-1 text-xs capitalize text-neutral-500">
              {auction.status} · ends {auction.endsAt.toLocaleString()}
            </p>
          </li>
        ))}
      </ul>
      <AdminLoadMoreFooter
        countHint={countHint}
        nextCursor={nextCursor}
        loadingMore={loadingMore}
        loadMoreError={loadMoreError}
        onLoadMore={loadMore}
      />
    </div>
  );
}