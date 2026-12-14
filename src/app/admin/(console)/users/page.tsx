export const dynamic = "force-dynamic";

import { AdminUsersMainContent } from "@/components/admin/admin-users-main-content";
import { listAdminUsers } from "@/lib/admin/user-management/service";
import { listPendingProducerApplications } from "@/lib/producer-application/service";

type SearchParams = Promise<{
  q?: string;
  filter?: string;
  status?: string;
}>;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const search = params.q?.trim() ?? "";
  const filterRaw = params.filter ?? "all";
  const statusRaw = params.status ?? "active";
  const filter =
    filterRaw === "members" || filterRaw === "producers" ? filterRaw : "all";
  const status = statusRaw === "removed" ? "removed" : "active";

  const [userList, applications] = await Promise.all([
    listAdminUsers({ search, filter, status }),
    listPendingProducerApplications(),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Users</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Member and producer directory with admin actions. Tap a person for
          remove, promote, or demote. Pending producer applications appear
          first, then the directory below.
        </p>
      </div>

      <AdminUsersMainContent
        userList={userList}
        applications={applications}
        search={search}
        filter={filter}
        status={status}
      />
    </div>
  );
}