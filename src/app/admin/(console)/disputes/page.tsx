export const dynamic = "force-dynamic";

import type { DisputeStatus } from "@prisma/client";
import Link from "next/link";

import { AdminDisputesList } from "@/components/admin/admin-disputes-list";
import { AdminListLoadMore } from "@/components/admin/admin-list-load-more";
import { listAdminDisputes } from "@/lib/admin/disputes/queries";

const STATUS_FILTERS: Array<{ value: DisputeStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "investigating", label: "Investigating" },
  { value: "resolved", label: "Resolved" },
  { value: "dismissed", label: "Dismissed" },
];

type SearchParams = Promise<{ status?: string; cursor?: string }>;

function parseStatus(raw: string | undefined): DisputeStatus | undefined {
  if (!raw) return undefined;
  const allowed: DisputeStatus[] = [
    "open",
    "investigating",
    "resolved",
    "dismissed",
  ];
  return allowed.includes(raw as DisputeStatus) ?
      (raw as DisputeStatus)
    : undefined;
}

export default async function AdminDisputesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const status = parseStatus(params.status);
  const { items: disputes, nextCursor } = await listAdminDisputes({
    status,
    cursor: params.cursor,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Disputes</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Review member disputes, link to orders, and record resolutions. Closed
          disputes cannot be reopened.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => {
          const active =
            filter.value === "all" ? !status : status === filter.value;
          const href =
            filter.value === "all" ?
              "/admin/disputes"
            : `/admin/disputes?status=${filter.value}`;
          return (
            <Link
              key={filter.value}
              href={href}
              className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold ${
                active ?
                  "bg-primary text-white"
                : "border border-neutral-300 bg-white text-neutral-800"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}
      </div>

      <AdminDisputesList disputes={disputes} />
      <AdminListLoadMore
        basePath="/admin/disputes"
        nextCursor={nextCursor}
        status={status}
      />
    </div>
  );
}