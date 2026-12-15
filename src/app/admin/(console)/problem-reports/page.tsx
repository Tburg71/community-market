export const dynamic = "force-dynamic";

import type { ProblemReportStatus } from "@prisma/client";
import Link from "next/link";

import { AdminListLoadMore } from "@/components/admin/admin-list-load-more";
import { AdminProblemReportsManagement } from "@/components/admin/admin-problem-reports-management";
import { listAdminProblemReports } from "@/lib/admin/problem-reports/queries";

const STATUS_FILTERS: Array<{ value: ProblemReportStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "investigating", label: "Investigating" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

type SearchParams = Promise<{ status?: string; cursor?: string }>;

function parseStatus(raw: string | undefined): ProblemReportStatus | undefined {
  if (!raw) return undefined;
  const allowed: ProblemReportStatus[] = [
    "open",
    "investigating",
    "resolved",
    "closed",
  ];
  return allowed.includes(raw as ProblemReportStatus) ?
      (raw as ProblemReportStatus)
    : undefined;
}

export default async function AdminProblemReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const status = parseStatus(params.status);
  const { items, nextCursor } = await listAdminProblemReports({
    status,
    cursor: params.cursor,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Problem reports</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Private bug and broken-behavior reports from members. Not shown on the
          public Feedback board. Submitter identity is visible here for follow-up.
          No SMS is sent for submissions or status changes.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => {
          const active =
            filter.value === "all" ? !status : status === filter.value;
          const href =
            filter.value === "all" ?
              "/admin/problem-reports"
            : `/admin/problem-reports?status=${filter.value}`;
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

      <AdminProblemReportsManagement items={items} />
      <AdminListLoadMore
        basePath="/admin/problem-reports"
        nextCursor={nextCursor}
        status={status}
      />
    </div>
  );
}