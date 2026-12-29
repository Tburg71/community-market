import { AdminUsersDirectory } from "@/components/admin/admin-users-directory";
import { ProducerApplicationsView } from "@/components/admin/producer-applications-view";
import type { ListAdminUsersResult } from "@/lib/admin/user-management/service";
import type { PendingProducerApplicationRow } from "@/lib/producer-application/service";

export type AdminUsersMainContentProps = {
  userList: Pick<ListAdminUsersResult, "users" | "nextCursor" | "totalCount">;
  applications: PendingProducerApplicationRow[];
  search: string;
  filter: string;
  status: string;
};

export function AdminUsersMainContent({
  userList,
  applications,
  search,
  filter,
  status,
}: AdminUsersMainContentProps) {
  return (
    <>
      <section className="space-y-3" aria-labelledby="admin-producer-requests-heading">
        <h2
          id="admin-producer-requests-heading"
          className="text-xs font-semibold uppercase tracking-wide text-neutral-500"
        >
          Producer requests
        </h2>
        <ProducerApplicationsView applications={applications} />
      </section>

      <AdminUsersDirectory
        initialUsers={userList.users}
        initialNextCursor={userList.nextCursor}
        totalCount={userList.totalCount}
        search={search}
        filter={filter}
        status={status}
      />
    </>
  );
}