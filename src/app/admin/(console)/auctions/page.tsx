export const dynamic = "force-dynamic";

import { listAdminAuctions } from "@/lib/admin/override/queries";

export default async function AdminAuctionsPage() {
  const auctions = await listAdminAuctions();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Auctions</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          Cross-community bid overview (read-only). Use Triage bid collusion
          signals to start investigations.
        </p>
      </div>

      {auctions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
          No auctions yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {auctions.map((auction) => (
            <li
              key={auction.id}
              className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
            >
              <p className="font-semibold text-neutral-900">
                {auction.productName} · {auction.producerName}
              </p>
              <p className="text-sm text-neutral-700">
                {auction.bidCount} bids
                {auction.currentHighCents != null ?
                  ` · high $${(auction.currentHighCents / 100).toFixed(2)}`
                : ""}{" "}
                · qty {auction.quantity}
              </p>
              <p className="mt-1 text-xs capitalize text-neutral-500">
                {auction.status} · ends {auction.endsAt.toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}