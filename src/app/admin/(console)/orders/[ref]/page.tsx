export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminOrderDetailView } from "@/components/admin/admin-order-detail-view";
import { loadAdminOrderDetail } from "@/lib/admin/override/admin-order-detail";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  const { ref } = await params;
  const order = await loadAdminOrderDetail(ref);
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/orders" className="text-sm font-semibold text-primary">
          ← Orders
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-neutral-900">
          Order #{order.displayRef}
        </h1>
        <p className="mt-1 text-sm text-neutral-600">{order.statusLabel}</p>
      </div>
      <AdminOrderDetailView order={order} />
    </div>
  );
}