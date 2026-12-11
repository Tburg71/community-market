"use client";

import { useEffect, useState } from "react";

type Match = { sentAt: string; summary: string };

type Alert = {
  id: string;
  keyword: string;
  status: "active" | "paused";
  matchesLast30Days: number;
};

export function KeywordAlertDetail({ alertId }: { alertId: string }) {
  const [alert, setAlert] = useState<Alert | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/settings/keywords/${alertId}`);
      if (!res.ok) {
        if (!cancelled) setError("Alert not found.");
        return;
      }
      const data = (await res.json()) as {
        alert: Alert;
        recentMatches: Match[];
      };
      if (cancelled) return;
      setAlert(data.alert);
      setMatches(data.recentMatches);
    })();
    return () => {
      cancelled = true;
    };
  }, [alertId]);

  if (error) {
    return <p className="px-4 py-6 text-sm text-danger">{error}</p>;
  }

  if (!alert) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-24">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">{alert.keyword}</h2>
        <p className="text-sm text-neutral-600">
          Status: {alert.status === "active" ? "Active" : "Paused"} ·{" "}
          {alert.matchesLast30Days} matches last 30 days
        </p>
      </div>

      <section>
        <h3 className="text-sm font-semibold text-neutral-900">Recent matches</h3>
        {matches.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-600">No matches in the last 30 days.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {matches.map((match) => (
              <li
                key={`${match.sentAt}-${match.summary}`}
                className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm"
              >
                <p className="text-neutral-800">{match.summary}</p>
                <p className="text-xs text-neutral-500">
                  {new Date(match.sentAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}