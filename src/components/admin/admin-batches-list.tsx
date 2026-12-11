import type { AdminBatchListRow } from "@/lib/admin/override/queries";

import { AdminReasonAction } from "./admin-reason-action";

export function AdminBatchesList({ batches }: { batches: AdminBatchListRow[] }) {
  if (batches.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No batches match this filter.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {batches.map((batch) => (
        <li
          key={batch.id}
          className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-neutral-900">
                {batch.productName} · {batch.producerName}
              </p>
              <p className="text-sm text-neutral-700">
                {batch.availableQuantity != null ?
                  `${batch.availableQuantity} available`
                : "Made to order"}{" "}
                · {batch.orderCount} orders
              </p>
            </div>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium capitalize text-neutral-700">
              {batch.status}
              {batch.paused ? " · paused" : ""}
            </span>
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            Opens {batch.openAt.toLocaleString()} · closes{" "}
            {batch.closeAt.toLocaleString()}
          </p>
          {batch.canCancel ? (
            <div className="mt-3">
              <AdminReasonAction
                label="Cancel batch"
                endpoint={`/api/admin/batches/${batch.id}/cancel`}
              />
            </div>
          ) : (
            <p className="mt-3 text-xs text-neutral-500">
              Cancel unavailable for terminal batches.
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}