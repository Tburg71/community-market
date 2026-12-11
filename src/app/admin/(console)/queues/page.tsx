export const dynamic = "force-dynamic";

import { listAdminQueueEntries } from "@/lib/admin/override/queries";

export default async function AdminQueuesPage() {
  const entries = await listAdminQueueEntries();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Queues</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          All queue entries across products (read-only demand signal).
        </p>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
          No queue entries.
        </p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
            >
              <p className="font-semibold text-neutral-900">
                {entry.productName} · {entry.producerName}
              </p>
              <p className="text-sm text-neutral-700">
                {entry.memberName} · qty {entry.quantity} · position{" "}
                {entry.position}
              </p>
              <p className="mt-1 text-xs capitalize text-neutral-500">
                {entry.status}
                {entry.targetDate ?
                  ` · target ${entry.targetDate.toLocaleDateString()}`
                : ""}{" "}
                · joined {entry.joinedAt.toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}