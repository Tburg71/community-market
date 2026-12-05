import type { OrderStatus } from "@prisma/client";
import { Suspense } from "react";

import { ProducerOrdersList } from "@/components/producer/producer-orders-list";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { listProducerOrders } from "@/lib/order/producer-order-service";

const VALID: OrderStatus[] = ["ordered", "ready", "picked_up", "cancelled"];

function parseFilter(raw: string | undefined): OrderStatus | "all" {
  if (raw && (VALID as string[]).includes(raw)) {
    return raw as OrderStatus;
  }
  return "all";
}

async function OrdersContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { userId } = await requireProducerPage();
  const params = await searchParams;
  const filter = parseFilter(params.status);
  const { groups } = await listProducerOrders(userId, filter);

  return <ProducerOrdersList initialGroups={groups} initialFilter={filter} />;
}

export default function ProducerOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <h1 className="text-lg font-semibold text-neutral-900">Orders</h1>
      <Suspense
        fallback={
          <p className="text-sm text-neutral-500">Loading orders…</p>
        }
      >
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}