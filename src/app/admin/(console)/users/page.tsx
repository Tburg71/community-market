export const dynamic = "force-dynamic";

import { ProducerApplicationsView } from "@/components/admin/producer-applications-view";
import { listPendingProducerApplications } from "@/lib/producer-application/service";

type SearchParams = Promise<{ producerApplications?: string }>;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await searchParams;
  const applications = await listPendingProducerApplications();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Users</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Member and producer directory with admin actions. Producer applications
          awaiting review are listed below — open from Triage when requests are
          pending.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Producer requests
        </h2>
        <ProducerApplicationsView applications={applications} />
      </section>
    </div>
  );
}