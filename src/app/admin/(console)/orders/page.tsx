export const dynamic = "force-dynamic";

import { AdminOrdersList } from "@/components/admin/admin-orders-list";
import { listAdminOrders } from "@/lib/admin/override/queries";

export default async function AdminOrdersPage() {
  const orderList = await listAdminOrders();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Orders</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Cross-community orders (read-only). Full pickup addresses and buyer
          ZIP on delivery orders are shown here and on order detail.
        </p>
      </div>
      <AdminOrdersList
        initialOrders={orderList.items}
        initialNextCursor={orderList.nextCursor}
        totalCount={orderList.totalCount}
      />
    </div>
  );
}