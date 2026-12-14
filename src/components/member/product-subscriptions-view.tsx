"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type ProductSubscription = {
  id: string;
  productId: string;
  productName: string;
  status: "active" | "paused";
  createdAt: string;
};

export function ProductSubscriptionsView() {
  const [subscriptions, setSubscriptions] = useState<ProductSubscription[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/settings/subscriptions");
    if (!res.ok) {
      setError("Could not load your Notify me list.");
      setLoading(false);
      return;
    }
    const data = (await res.json()) as {
      subscriptions: ProductSubscription[];
    };
    setSubscriptions(data.subscriptions);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const unsubscribe = async (subscription: ProductSubscription) => {
    setPendingId(subscription.id);
    setError(null);
    const res = await fetch(`/api/settings/subscriptions/${subscription.id}`, {
      method: "DELETE",
    });
    setPendingId(null);
    if (!res.ok) {
      setError("Could not unsubscribe.");
      return;
    }
    await load();
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-24">
      <p className="text-sm text-neutral-700">
        We&apos;ll text you when a producer opens a new batch for a product
        you&apos;re tracking. Turn off all product batch alerts from{" "}
        <Link href="/settings/sms" className="font-semibold text-primary">
          SMS preferences
        </Link>
        .
      </p>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {subscriptions.length === 0 ? (
        <p className="text-sm text-neutral-600">
          No products on your Notify me list yet. On a product page, tap{" "}
          <span className="font-semibold text-neutral-800">
            Notify me when available
          </span>{" "}
          or browse{" "}
          <Link href="/browse" className="font-semibold text-primary">
            products
          </Link>
          .
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {subscriptions.map((subscription) => (
            <li
              key={subscription.id}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Link
                  href={`/p/${subscription.productId}`}
                  className="text-base font-semibold text-neutral-900"
                >
                  {subscription.productName}
                </Link>
                <button
                  type="button"
                  onClick={() => void unsubscribe(subscription)}
                  disabled={pendingId === subscription.id}
                  className="flex min-h-11 min-w-11 items-center justify-center text-danger disabled:opacity-50"
                  aria-label={`Unsubscribe from ${subscription.productName}`}
                >
                  <Trash2 size={18} aria-hidden />
                </button>
              </div>
              <p className="mt-1 text-sm text-neutral-600">
                New batch alerts on
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}