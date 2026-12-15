export const dynamic = "force-dynamic";

import type { AdminActionKind } from "@prisma/client";

import { AdminAuditList } from "@/components/admin/admin-audit-list";
import { listAdminAuditLog } from "@/lib/admin/override/queries";

type SearchParams = Promise<{ action?: string }>;

const FILTER_ACTIONS: AdminActionKind[] = [
  "entity_cancellation",
  "entity_removal",
  "trust_rating_void",
  "feedback_moderation",
  "problem_report_moderation",
  "dispute_action",
  "producer_request_decision",
  "role_change",
  "person_sanction",
  "other",
];

function parseAction(raw: string | undefined): AdminActionKind | undefined {
  if (!raw) return undefined;
  return FILTER_ACTIONS.includes(raw as AdminActionKind) ?
      (raw as AdminActionKind)
    : undefined;
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const action = parseAction(params.action);
  const auditList = await listAdminAuditLog({ action });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Audit log</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Append-only record of admin actions. Not editable or deletable.
        </p>
      </div>

      <form method="get" className="flex flex-wrap gap-2">
        <a
          href="/admin/audit"
          className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold ${
            !action ?
              "bg-primary text-white"
            : "border border-neutral-300 bg-white text-neutral-800"
          }`}
        >
          All actions
        </a>
        {FILTER_ACTIONS.map((kind) => (
          <button
            key={kind}
            type="submit"
            name="action"
            value={kind}
            className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
              action === kind ?
                "bg-primary text-white"
              : "border border-neutral-300 bg-white text-neutral-800"
            }`}
          >
            {kind.replace(/_/g, " ")}
          </button>
        ))}
      </form>

      <AdminAuditList
        initialRows={auditList.items}
        initialNextCursor={auditList.nextCursor}
        totalCount={auditList.totalCount}
        actionFilter={action}
      />
    </div>
  );
}