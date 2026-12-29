export const dynamic = "force-dynamic";

import type { FeedbackStatus } from "@prisma/client";
import Link from "next/link";

import { AdminFeedbackManagement } from "@/components/admin/admin-feedback-management";
import { AdminListLoadMore } from "@/components/admin/admin-list-load-more";
import { listAdminFeedback } from "@/lib/admin/feedback/queries";

const STATUS_FILTERS: Array<{ value: FeedbackStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
  { value: "declined", label: "Declined" },
];

type SearchParams = Promise<{ status?: string; cursor?: string }>;

function parseStatus(raw: string | undefined): FeedbackStatus | undefined {
  if (!raw) return undefined;
  const allowed: FeedbackStatus[] = [
    "open",
    "planned",
    "in_progress",
    "done",
    "declined",
  ];
  return allowed.includes(raw as FeedbackStatus) ?
      (raw as FeedbackStatus)
    : undefined;
}

export default async function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const status = parseStatus(params.status);
  const { items, nextCursor } = await listAdminFeedback({
    status,
    cursor: params.cursor,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Feedback</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Platform improvement suggestions sorted by vote score. Change status
          with a reason, edit the member-visible admin note, or mark declined.
          Feedback is never deleted.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => {
          const active =
            filter.value === "all" ? !status : status === filter.value;
          const href =
            filter.value === "all" ?
              "/admin/feedback"
            : `/admin/feedback?status=${filter.value}`;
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

      <AdminFeedbackManagement items={items} />
      <AdminListLoadMore
        basePath="/admin/feedback"
        nextCursor={nextCursor}
        status={status}
      />
    </div>
  );
}