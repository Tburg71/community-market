import Link from "next/link";

import type { AdminDisputeListItem } from "@/lib/admin/disputes/queries";

const STATUS_CLASS: Record<AdminDisputeListItem["status"], string> = {
  open: "bg-neutral-100 text-neutral-800",
  investigating: "bg-[#E8F1FF] text-[#0B4F9E]",
  resolved: "bg-[#E6F6EC] text-[#0B6B3A]",
  dismissed: "bg-neutral-100 text-neutral-600",
};

export function AdminDisputesList({ disputes }: { disputes: AdminDisputeListItem[] }) {
  if (disputes.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No disputes match this filter.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {disputes.map((dispute) => (
        <li key={dispute.id}>
          <Link
            href={`/admin/disputes/${dispute.id}`}
            className="block rounded-lg border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-primary/40"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-neutral-900">{dispute.displayRef}</p>
                <p className="mt-1 text-sm text-neutral-800">
                  {dispute.reporterName} · against {dispute.counterpartyName}
                </p>
                <p className="mt-1 text-sm text-neutral-600">{dispute.notePreview}</p>
                {dispute.orderDisplayRef ? (
                  <p className="mt-1 text-xs text-neutral-500">
                    Order {dispute.orderDisplayRef}
                  </p>
                ) : null}
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_CLASS[dispute.status]}`}
              >
                {dispute.status.replace("_", " ")}
              </span>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              Filed {new Date(dispute.createdAt).toLocaleString()}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}