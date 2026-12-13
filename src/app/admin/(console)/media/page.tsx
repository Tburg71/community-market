export const dynamic = "force-dynamic";

import { AdminMediaList } from "@/components/admin/admin-media-list";
import {
  listAdminPaymentQrs,
  listAdminProductMedia,
} from "@/lib/admin/override/queries";

export default async function AdminMediaPage() {
  const [productMediaList, paymentQrList] = await Promise.all([
    listAdminProductMedia(),
    listAdminPaymentQrs(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Media</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Product images, videos, and payment QR codes. Removals require a reason
          and appear in the audit log.
        </p>
      </div>
      <AdminMediaList
        initialProductMedia={productMediaList.items}
        initialProductNextCursor={productMediaList.nextCursor}
        initialProductTotalCount={productMediaList.totalCount}
        initialPaymentQrs={paymentQrList.items}
        initialPaymentNextCursor={paymentQrList.nextCursor}
        initialPaymentTotalCount={paymentQrList.totalCount}
      />
    </div>
  );
}