import Link from "next/link";

import type { TriageSnapshot } from "@/lib/admin/triage-types";

function TriageSection({
  title,
  cards,
  emptyMessage,
}: {
  title: string;
  cards: TriageSnapshot["openItems"];
  emptyMessage: string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
        {title}
      </h2>
      {cards.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
          {emptyMessage}
        </p>
      ) : (
        <ul className="space-y-3">
          {cards.map((card) => (
            <li key={card.id}>
              <Link
                href={card.href}
                className="block rounded-lg border border-neutral-200 bg-white p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-tint/30"
              >
                <p className="font-semibold text-neutral-900">{card.title}</p>
                <p className="mt-1 text-sm text-neutral-700">{card.description}</p>
                <span className="mt-3 inline-flex text-sm font-semibold text-primary">
                  {card.reviewLabel ?? "Review"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function TriageView({ snapshot }: { snapshot: TriageSnapshot }) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Triage</h1>
        <p className="mt-1 text-sm text-neutral-700">
          Open items need action; signals are informational. There is no flagged
          product-review queue (transaction trust only).
        </p>
      </div>

      <TriageSection
        title="Open items"
        cards={snapshot.openItems}
        emptyMessage="Nothing awaiting action right now."
      />

      <TriageSection
        title="Signals"
        cards={snapshot.signals}
        emptyMessage="No active signals."
      />
    </div>
  );
}