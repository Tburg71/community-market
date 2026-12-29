export const dynamic = "force-dynamic";

import { AdminAuctionsList } from "@/components/admin/admin-auctions-list";
import { listAdminAuctions } from "@/lib/admin/override/queries";

export default async function AdminAuctionsPage() {
  const auctionList = await listAdminAuctions();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Auctions</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Cross-community bid overview (read-only). Use Triage bid collusion
          signals to start investigations.
        </p>
      </div>

      <AdminAuctionsList
        initialAuctions={auctionList.items}
        initialNextCursor={auctionList.nextCursor}
        totalCount={auctionList.totalCount}
      />
    </div>
  );
}