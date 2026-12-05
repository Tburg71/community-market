import Link from "next/link";
import { notFound } from "next/navigation";

import { ProducerOrderDetailView } from "@/components/producer/producer-order-detail-view";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { loadProducerOrderDetail } from "@/lib/order/producer-order-service";

export default async function ProducerOrderDetailPage({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  const { userId } = await requireProducerPage();
  const { ref } = await params;
  const order = await loadProducerOrderDetail(userId, ref);
  if (!order) {
    notFound();
  }

  return (
    <>
      <header className="flex min-h-12 items-center gap-2 border-b border-neutral-200 bg-white px-2">
        <Link
          href="/producer/orders"
          className="flex min-h-11 min-w-11 items-center justify-center text-sm font-semibold text-primary"
        >
          ← Back
        </Link>
        <h1 className="text-base font-semibold text-neutral-900">
          Order #{order.displayRef}
        </h1>
      </header>
      <ProducerOrderDetailView initial={order} />
    </>
  );
}