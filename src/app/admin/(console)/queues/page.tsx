export const dynamic = "force-dynamic";

import { AdminQueuesList } from "@/components/admin/admin-queues-list";
import { listAdminQueueEntries } from "@/lib/admin/override/queries";

export default async function AdminQueuesPage() {
  const queueList = await listAdminQueueEntries();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Queues</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          All queue entries across products (read-only demand signal).
        </p>
      </div>

      <AdminQueuesList
        initialEntries={queueList.items}
        initialNextCursor={queueList.nextCursor}
        totalCount={queueList.totalCount}
      />
    </div>
  );
}