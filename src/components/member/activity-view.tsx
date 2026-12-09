"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import type { MemberActivityDto } from "@/lib/activity/member-activity-types";

import { usePullToRefresh } from "./use-pull-to-refresh";

type ActivityTab = "orders" | "bids" | "queue";

const TAB_LABELS: Record<ActivityTab, string> = {
  orders: "Orders",
  bids: "Bids",
  queue: "Queue",
};

const EMPTY_MESSAGES: Record<ActivityTab, string> = {
  orders: "No orders yet.",
  bids: "No active bids.",
  queue: "Nothing queued.",
};

function StatusBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
      {label}
    </span>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="mb-2 text-xs font-bold tracking-wide text-neutral-500">
      {children}
    </h2>
  );
}

function ActivityCard({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="block rounded-lg border border-neutral-200 bg-white p-4 shadow-sm active:bg-neutral-50"
    >
      {children}
    </Link>
  );
}

function OrdersTab({ data }: { data: MemberActivityDto["orders"] }) {
  const hasAny = data.active.length > 0 || data.past.length > 0;
  if (!hasAny) {
    return (
      <p className="py-8 text-center text-sm text-neutral-600">
        {EMPTY_MESSAGES.orders}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {data.active.length > 0 ? (
        <section>
          <SectionTitle>Active</SectionTitle>
          <ul className="space-y-3">
            {data.active.map((row) => (
              <li key={row.id}>
                <ActivityCard href={row.href}>
                  <p className="font-semibold text-neutral-900">
                    {row.productTitle} · {row.producerName}
                  </p>
                  <p className="mt-1 text-sm text-neutral-700">{row.detailLine}</p>
                  <p className="mt-2 text-sm text-neutral-600">{row.placedLine}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                    <span>{row.pickupLine}</span>
                    <StatusBadge label={row.statusLabel} />
                  </p>
                </ActivityCard>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.past.length > 0 ? (
        <section>
          <SectionTitle>Past</SectionTitle>
          <ul className="space-y-3">
            {data.past.map((row) => (
              <li key={row.id}>
                <ActivityCard href={row.href}>
                  <p className="font-semibold text-neutral-900">
                    {row.productTitle} · {row.producerName}
                  </p>
                  <p className="mt-1 text-sm text-neutral-700">{row.detailLine}</p>
                  <p className="mt-2 text-sm text-neutral-600">{row.placedLine}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                    <span>{row.pickupLine}</span>
                    <StatusBadge label={row.statusLabel} />
                  </p>
                </ActivityCard>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function BidsTab({ data }: { data: MemberActivityDto["bids"] }) {
  const hasAny = data.active.length > 0 || data.past.length > 0;
  if (!hasAny) {
    return (
      <p className="py-8 text-center text-sm text-neutral-600">
        {EMPTY_MESSAGES.bids}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {data.active.length > 0 ? (
        <section>
          <SectionTitle>Active</SectionTitle>
          <ul className="space-y-3">
            {data.active.map((row) => (
              <li key={row.id}>
                <ActivityCard href={row.href}>
                  <p className="font-semibold text-neutral-900">
                    {row.productTitle} · {row.producerName}
                  </p>
                  <p className="mt-1 text-sm text-neutral-700">
                    Your bid {row.bidAmountLabel} · High {row.currentHighLabel}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                    <span>{row.pickupLine}</span>
                    <StatusBadge label={row.statusLabel} />
                  </p>
                </ActivityCard>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.past.length > 0 ? (
        <section>
          <SectionTitle>Past</SectionTitle>
          <ul className="space-y-3">
            {data.past.map((row) => (
              <li key={row.id}>
                <ActivityCard href={row.href}>
                  <p className="font-semibold text-neutral-900">
                    {row.productTitle} · {row.producerName}
                  </p>
                  <p className="mt-1 text-sm text-neutral-700">
                    Your bid {row.bidAmountLabel} · High {row.currentHighLabel}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                    <span>{row.pickupLine}</span>
                    <StatusBadge label={row.statusLabel} />
                  </p>
                </ActivityCard>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function QueueTab({ data }: { data: MemberActivityDto["queue"] }) {
  const hasAny = data.active.length > 0 || data.past.length > 0;
  if (!hasAny) {
    return (
      <p className="py-8 text-center text-sm text-neutral-600">
        {EMPTY_MESSAGES.queue}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {data.active.length > 0 ? (
        <section>
          <SectionTitle>Active</SectionTitle>
          <ul className="space-y-3">
            {data.active.map((row) => (
              <li key={row.id}>
                <ActivityCard href={row.href}>
                  <p className="font-semibold text-neutral-900">
                    {row.productTitle} · {row.producerName}
                  </p>
                  <p className="mt-1 text-sm text-neutral-700">
                    Position {row.position} · {row.targetDateLabel}
                  </p>
                  <p className="mt-2">
                    <StatusBadge label={row.statusLabel} />
                  </p>
                </ActivityCard>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.past.length > 0 ? (
        <section>
          <SectionTitle>Past</SectionTitle>
          <ul className="space-y-3">
            {data.past.map((row) => (
              <li key={row.id}>
                <ActivityCard href={row.href}>
                  <p className="font-semibold text-neutral-900">
                    {row.productTitle} · {row.producerName}
                  </p>
                  <p className="mt-1 text-sm text-neutral-700">
                    Position {row.position} · {row.targetDateLabel}
                  </p>
                  <p className="mt-2">
                    <StatusBadge label={row.statusLabel} />
                  </p>
                </ActivityCard>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function ActivityView() {
  const [tab, setTab] = useState<ActivityTab>("orders");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activity, setActivity] = useState<MemberActivityDto | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/me/activity");
    if (!res.ok) {
      throw new Error("Could not load activity");
    }
    const data = (await res.json()) as { activity: MemberActivityDto };
    setActivity(data.activity);
    setError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
        if (!cancelled) setLoading(false);
      } catch {
        if (!cancelled) {
          setError("Could not load activity. Pull down to try again.");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const refresh = useCallback(async () => {
    try {
      await load();
    } catch {
      setError("Could not refresh. Try again.");
    }
  }, [load]);

  const { pullDistance, refreshing, pullHandlers } = usePullToRefresh(refresh);

  const tabCounts = activity
    ? {
        orders: activity.orders.active.length + activity.orders.past.length,
        bids: activity.bids.active.length + activity.bids.past.length,
        queue: activity.queue.active.length + activity.queue.past.length,
      }
    : { orders: 0, bids: 0, queue: 0 };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      {...pullHandlers}
    >
      {(pullDistance > 0 || refreshing) && (
        <p
          className="pointer-events-none text-center text-xs text-neutral-500"
          role="status"
          style={{
            height: refreshing ? 32 : Math.min(pullDistance, 48),
            lineHeight: refreshing ? "32px" : `${Math.min(pullDistance, 48)}px`,
          }}
        >
          {refreshing ? "Refreshing…" : pullDistance >= 72 ? "Release to refresh" : "Pull to refresh"}
        </p>
      )}

      <div
        className="flex gap-1 border-b border-neutral-200 bg-white px-2"
        role="tablist"
        aria-label="Activity type"
      >
        {(Object.keys(TAB_LABELS) as ActivityTab[]).map((key) => {
          const selected = tab === key;
          const count = tabCounts[key];
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`min-h-11 flex-1 rounded-t-md px-2 py-2 text-sm font-semibold ${
                selected
                  ? "border-b-2 border-primary text-primary"
                  : "text-neutral-600"
              }`}
              onClick={() => setTab(key)}
            >
              {TAB_LABELS[key]}
              {count > 0 ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      <main className="flex-1 overflow-y-auto px-4 py-4 pb-24">
        {loading ? (
          <p className="text-sm text-neutral-700" role="status">
            Loading…
          </p>
        ) : error ? (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : activity ? (
          <>
            {tab === "orders" ? <OrdersTab data={activity.orders} /> : null}
            {tab === "bids" ? <BidsTab data={activity.bids} /> : null}
            {tab === "queue" ? <QueueTab data={activity.queue} /> : null}
          </>
        ) : null}
      </main>
    </div>
  );
}