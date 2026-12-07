import Link from "next/link";
import { notFound } from "next/navigation";

import {
  formatQueueTargetDateLabel,
  queueStatusBadgeLabel,
} from "@/lib/activity/member-activity-display";
import { loadProducerProductQueueEntries } from "@/lib/queue/producer-summary";
import { requireProducerPage } from "@/lib/producer/page-guard";

type PageProps = { params: Promise<{ id: string }> };

export default async function ProducerProductQueuePage({ params }: PageProps) {
  const { userId } = await requireProducerPage();
  const { id: productId } = await params;

  const data = await loadProducerProductQueueEntries(userId, productId);
  if (!data) {
    notFound();
  }

  const { product, entries } = data;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <Link
        href={`/producer/products/${product.id}`}
        className="text-sm font-semibold text-primary"
      >
        ← Product
      </Link>

      <div>
        <h1 className="text-lg font-semibold text-neutral-900">Queue</h1>
        <p className="text-sm text-neutral-600">{product.name}</p>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-neutral-600">No members are waiting in queue.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-md border border-neutral-200 bg-white p-3 text-sm"
            >
              <p className="font-semibold text-neutral-900">
                #{entry.position} · {entry.member.displayName}
              </p>
              <p className="mt-1 text-neutral-700">
                Qty {entry.quantity} ·{" "}
                {formatQueueTargetDateLabel(entry.targetDate)}
              </p>
              <p className="mt-2 text-xs font-semibold text-neutral-600">
                {queueStatusBadgeLabel(entry.status)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}