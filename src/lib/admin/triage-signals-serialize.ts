import type { TriageSignalFlagClientRow } from "@/components/admin/triage-signals-view";

import type { TriageSignalFlagRow } from "./triage-signals-service";

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function serializeTriageSignalFlags(
  rows: TriageSignalFlagRow[],
): TriageSignalFlagClientRow[] {
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    createdAtLabel: formatDate(row.createdAt),
    lastComputedAtLabel: formatDate(row.lastComputedAt),
    memberId: row.memberId,
    memberDisplayName: row.memberDisplayName,
    producerId: row.producerId,
    producerDisplayName: row.producerDisplayName,
    productId: row.productId,
    productName: row.productName,
    winCount: row.winCount,
    badOrderCount: row.badOrderCount,
    queueCancelCount: row.queueCancelCount,
    bids: row.bids.map((bid) => ({
      bidId: bid.bidId,
      auctionId: bid.auctionId,
      amountCents: bid.amountCents,
      placedAtLabel: formatDate(bid.placedAt),
      orderId: bid.orderId,
      orderStatus: bid.orderStatus,
    })),
    queueEntries: row.queueEntries.map((entry) => ({
      queueEntryId: entry.queueEntryId,
      joinedAtLabel: formatDate(entry.joinedAt),
      quantity: entry.quantity,
      status: entry.status,
    })),
  }));
}