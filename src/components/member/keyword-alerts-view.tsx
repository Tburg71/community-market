"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type KeywordAlert = {
  id: string;
  keyword: string;
  status: "active" | "paused";
  matchesLast30Days: number;
};

export function KeywordAlertsView() {
  const [alerts, setAlerts] = useState<KeywordAlert[]>([]);
  const [keyword, setKeyword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/settings/keywords");
    if (!res.ok) {
      setError("Could not load keyword alerts.");
      setLoading(false);
      return;
    }
    const data = (await res.json()) as { alerts: KeywordAlert[] };
    setAlerts(data.alerts);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addKeyword = async () => {
    setPending(true);
    setError(null);
    const res = await fetch("/api/settings/keywords", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword }),
    });
    setPending(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(body?.error ?? "Could not add keyword.");
      return;
    }
    setKeyword("");
    await load();
  };

  const toggleAlert = async (alert: KeywordAlert) => {
    const next = alert.status === "active" ? "paused" : "active";
    const res = await fetch(`/api/settings/keywords/${alert.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) {
      setError("Could not update alert.");
      return;
    }
    await load();
  };

  const deleteAlert = async (alertId: string) => {
    const res = await fetch(`/api/settings/keywords/${alertId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setError("Could not delete alert.");
      return;
    }
    await load();
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading keyword alerts…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-24">
      <p className="text-sm text-neutral-700">
        We&apos;ll text you when a new product or skill matches one of these
        keywords. Up to 5 alerts per day.
      </p>

      <div className="flex gap-2">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="e.g. milk"
          className="min-h-11 flex-1 rounded-md border border-neutral-200 px-3 text-sm"
          aria-label="New keyword"
        />
        <button
          type="button"
          onClick={() => void addKeyword()}
          disabled={pending || !keyword.trim()}
          className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Add
        </button>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {alerts.length === 0 ? (
        <p className="text-sm text-neutral-600">
          No keyword alerts yet. Add your first keyword above.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Link
                  href={`/settings/keywords/${alert.id}`}
                  className="text-base font-semibold text-neutral-900"
                >
                  {alert.keyword}
                </Link>
                <AlertRowControls
                  alert={alert}
                  onToggle={() => void toggleAlert(alert)}
                  onDelete={() => void deleteAlert(alert.id)}
                />
              </div>
              <p className="mt-1 text-sm text-neutral-600">
                {alert.matchesLast30Days} match
                {alert.matchesLast30Days === 1 ? "" : "es"} last 30 days
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AlertRowControls({
  alert,
  onToggle,
  onDelete,
}: {
  alert: KeywordAlert;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onToggle}
        className="min-h-11 min-w-11 rounded-md border border-neutral-200 px-2 text-xs font-semibold"
        aria-pressed={alert.status === "active"}
      >
        {alert.status === "active" ? "ON" : "OFF"}
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="flex min-h-11 min-w-11 items-center justify-center text-danger"
        aria-label={`Delete keyword ${alert.keyword}`}
      >
        <Trash2 size={18} aria-hidden />
      </button>
    </div>
  );
}