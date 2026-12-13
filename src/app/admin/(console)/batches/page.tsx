export const dynamic = "force-dynamic";

import type { BatchStatus } from "@prisma/client";

import { AdminBatchesList } from "@/components/admin/admin-batches-list";
import { listAdminBatches } from "@/lib/admin/override/queries";

type SearchParams = Promise<{ status?: string }>;

const STATUS_OPTIONS: Array<{ value: BatchStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "ready", label: "Ready" },
  { value: "scheduled", label: "Scheduled" },
  { value: "cancelled", label: "Cancelled" },
];

function parseStatus(raw: string | undefined): BatchStatus | "all" {
  if (!raw || raw === "all") return "all";
  if (STATUS_OPTIONS.some((o) => o.value === raw)) {
    return raw as BatchStatus;
  }
  return "all";
}

export default async function AdminBatchesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const status = parseStatus(params.status);
  const batchList = await listAdminBatches({ status });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Batches</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          All batches across producers. Cancel with reason applies the standard
          cascade and notifies members and the producer.
        </p>
      </div>

      <form method="get" className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="submit"
            name="status"
            value={option.value}
            className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
              status === option.value ?
                "bg-primary text-white"
              : "border border-neutral-300 bg-white text-neutral-800"
            }`}
          >
            {option.label}
          </button>
        ))}
      </form>

      <AdminBatchesList
        initialBatches={batchList.items}
        initialNextCursor={batchList.nextCursor}
        totalCount={batchList.totalCount}
        status={status}
      />
    </div>
  );
}