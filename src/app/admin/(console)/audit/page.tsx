export const dynamic = "force-dynamic";

import type { AdminActionKind } from "@prisma/client";

import { listAdminAuditLog } from "@/lib/admin/override/queries";

type SearchParams = Promise<{ action?: string }>;

const FILTER_ACTIONS: AdminActionKind[] = [
  "entity_cancellation",
  "entity_removal",
  "trust_rating_void",
  "feedback_moderation",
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
  const rows = await listAdminAuditLog({ action });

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

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
          No admin actions recorded yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
            >
              <p className="text-sm font-medium text-neutral-900">
                {row.adminName} · {row.action.replace(/_/g, " ")}
              </p>
              <p className="text-sm text-neutral-700">{row.reason}</p>
              <p className="mt-1 text-xs text-neutral-500">
                {row.targetEntityType}
                {row.targetEntityId ? ` ${row.targetEntityId}` : ""}
                {row.targetPersonName ? ` · ${row.targetPersonName}` : ""} ·{" "}
                {row.createdAt.toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}