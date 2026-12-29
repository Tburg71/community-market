"use client";

import type { TriageSignalKind } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type TriageSignalFlagClientRow = {
  id: string;
  kind: TriageSignalKind;
  createdAtLabel: string;
  lastComputedAtLabel: string;
  memberId: string;
  memberDisplayName: string;
  producerId: string | null;
  producerDisplayName: string | null;
  productId: string | null;
  productName: string | null;
  winCount: number | null;
  badOrderCount: number | null;
  queueCancelCount: number | null;
  bids: {
    bidId: string;
    auctionId: string;
    amountCents: number;
    placedAtLabel: string;
    orderId: string | null;
    orderStatus: string | null;
  }[];
  queueEntries: {
    queueEntryId: string;
    joinedAtLabel: string;
    quantity: number;
    status: string;
  }[];
};

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function kindLabel(kind: TriageSignalKind): string {
  if (kind === "bid_collusion") return "Bid collusion";
  return "Queue cancel";
}

type ActiveFilter = "all" | TriageSignalKind;

const FILTER_TABS: { id: ActiveFilter; label: string; href: string }[] = [
  { id: "all", label: "All", href: "/admin/signals" },
  {
    id: "bid_collusion",
    label: "Bid collusion",
    href: "/admin/signals?kind=bid-collusion",
  },
  {
    id: "queue_cancel",
    label: "Queue cancel",
    href: "/admin/signals?kind=queue-cancel",
  },
];

function InvestigationList({
  title,
  rows,
}: {
  title: string;
  rows: {
    id: string;
    primary: string;
    secondary: string;
    href?: string;
  }[];
}) {
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-neutral-800">{title}</p>
      <ul className="mt-2 divide-y divide-neutral-100 rounded-lg border border-neutral-100">
        {rows.map((row) => (
          <li key={row.id} className="px-3 py-2 text-sm">
            {row.href ? (
              <Link
                href={row.href}
                className="font-medium text-neutral-900 underline-offset-2 hover:underline"
              >
                {row.primary}
              </Link>
            ) : (
              <p className="font-medium text-neutral-900">{row.primary}</p>
            )}
            <p className="text-neutral-600">{row.secondary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TriageSignalsView({
  flags,
  activeKind,
}: {
  flags: TriageSignalFlagClientRow[];
  activeKind: ActiveFilter;
}) {
  const router = useRouter();
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function dismiss(flagId: string) {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/triage-signals/${flagId}/dismiss`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const payload: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Dismiss failed");
        return;
      }
      setDismissingId(null);
      setReason("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Triage signals</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Internal anti-gaming flags from the daily job. Investigate linked bids or
          queue events; dismiss when reviewed. No automated enforcement.
        </p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Signal filters">
        {FILTER_TABS.map((tab) => {
          const selected = tab.id === activeKind;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={
                selected
                  ? "rounded-full bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white"
                  : "rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              }
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {flags.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
          No open signal flags for this filter.
        </p>
      ) : (
        <ul className="space-y-4">
          {flags.map((flag) => (
            <li
              key={flag.id}
              className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                    {kindLabel(flag.kind)}
                  </p>
                  <p className="mt-1 font-semibold text-neutral-900">
                    {flag.kind === "bid_collusion" ? (
                      <>
                        Bidder{" "}
                        <Link
                          href={`/admin/users/${flag.memberId}`}
                          className="underline decoration-neutral-300 underline-offset-2"
                        >
                          {flag.memberDisplayName}
                        </Link>
                        {" · "}
                        Producer{" "}
                        <Link
                          href={`/admin/users/${flag.producerId ?? ""}`}
                          className="underline decoration-neutral-300 underline-offset-2"
                        >
                          {flag.producerDisplayName}
                        </Link>
                      </>
                    ) : (
                      <>
                        Member{" "}
                        <Link
                          href={`/admin/users/${flag.memberId}`}
                          className="underline decoration-neutral-300 underline-offset-2"
                        >
                          {flag.memberDisplayName}
                        </Link>
                        {" · "}
                        Product {flag.productName ?? flag.productId}
                      </>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-neutral-700">
                    {flag.kind === "bid_collusion"
                      ? `${flag.winCount ?? 0} wins, ${flag.badOrderCount ?? 0} cancelled or never picked up`
                      : `${flag.queueCancelCount ?? 0} queue cancels in window`}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Flagged {flag.createdAtLabel} · last computed{" "}
                    {flag.lastComputedAtLabel}
                  </p>
                </div>
                <button
                  type="button"
                  className="min-h-11 min-w-11 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-900 hover:bg-neutral-50"
                  onClick={() => {
                    setDismissingId(flag.id);
                    setReason("");
                    setError(null);
                  }}
                >
                  Dismiss
                </button>
              </div>

              {flag.kind === "bid_collusion" && flag.bids.length > 0 ? (
                <InvestigationList
                  title="Won bids (investigate)"
                  rows={flag.bids.map((bid) => ({
                    id: bid.bidId,
                    primary: `${formatCents(bid.amountCents)} · auction ${bid.auctionId.slice(0, 8)}… · ${bid.placedAtLabel}`,
                    secondary: bid.orderId
                      ? `Order ${bid.orderId.slice(0, 8)}… · ${bid.orderStatus}`
                      : "No order linked",
                    href: bid.orderId
                      ? `/admin/orders?highlight=${bid.orderId}`
                      : `/admin/auctions`,
                  }))}
                />
              ) : null}

              {flag.kind === "queue_cancel" && flag.queueEntries.length > 0 ? (
                <InvestigationList
                  title="Cancelled queue entries"
                  rows={flag.queueEntries.map((entry) => ({
                    id: entry.queueEntryId,
                    primary: `Joined ${entry.joinedAtLabel} · qty ${entry.quantity}`,
                    secondary: entry.status,
                    href: "/admin/orders",
                  }))}
                />
              ) : null}

              {dismissingId === flag.id ? (
                <div className="mt-4 space-y-2 rounded-lg border border-neutral-100 bg-neutral-50 p-3">
                  <label className="block text-sm font-medium text-neutral-800">
                    Dismissal reason (logged)
                    <textarea
                      className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      className="min-h-11 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                      onClick={() => void dismiss(flag.id)}
                    >
                      {submitting ? "Saving…" : "Confirm dismiss"}
                    </button>
                    <button
                      type="button"
                      className="min-h-11 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium"
                      onClick={() => setDismissingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}