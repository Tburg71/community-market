export const dynamic = "force-dynamic";

import { AdminProducerPlansView } from "@/components/admin/admin-producer-plans-view";
import {
  loadAdminProducerPlans,
  type ProducerPlanFilter,
} from "@/lib/admin/producer-plans/queries";

export default async function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter: filterParam } = await searchParams;
  const filter: ProducerPlanFilter =
    filterParam === "past-due" ||
    filterParam === "expiring" ||
    filterParam === "over-free-cap" ?
      filterParam
    : "all";

  const rows = await loadAdminProducerPlans(filter);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">
          Subscriptions and plans
        </h1>
        <p className="mt-1 text-sm text-neutral-700">
          Producer plan status, renewals, and tier changes. Every action is logged
          and SMS the producer.
        </p>
      </header>
      <AdminProducerPlansView rows={rows} filter={filter} />
    </div>
  );
}