export const dynamic = "force-dynamic";

import { listAdminKeywordAlertGroups } from "@/lib/admin/override/queries";

export default async function AdminKeywordsPage() {
  const groups = await listAdminKeywordAlertGroups();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Keyword alerts</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Member keyword demand signals (read-only), grouped by keyword.
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
          No keyword alerts yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {groups.map((group) => (
            <li
              key={group.keyword}
              className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
            >
              <p className="font-semibold text-neutral-900">{group.keyword}</p>
              <p className="text-sm text-neutral-700">
                {group.memberCount} member
                {group.memberCount === 1 ? "" : "s"} tracking ({group.activeCount}{" "}
                active, {group.pausedCount} paused)
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}