import type {
  AdminMediaProductRow,
  AdminPaymentQrRow,
} from "@/lib/admin/override/queries";

import { AdminReasonAction } from "./admin-reason-action";

export function AdminMediaList({
  productMedia,
  paymentQrs,
}: {
  productMedia: AdminMediaProductRow[];
  paymentQrs: AdminPaymentQrRow[];
}) {
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Product media
        </h2>
        {productMedia.length === 0 ? (
          <p className="text-sm text-neutral-600">No product media.</p>
        ) : (
          <ul className="space-y-3">
            {productMedia.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-medium text-neutral-900">
                    {item.productName} · {item.producerName}
                  </p>
                  <p className="text-sm capitalize text-neutral-600">
                    {item.kind}
                  </p>
                </div>
                <AdminReasonAction
                  label="Remove media"
                  endpoint={`/api/admin/media/product/${item.id}/remove`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Payment QR codes
        </h2>
        {paymentQrs.length === 0 ? (
          <p className="text-sm text-neutral-600">No active QR codes.</p>
        ) : (
          <ul className="space-y-3">
            {paymentQrs.map((qr) => (
              <li
                key={qr.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-medium text-neutral-900">{qr.personName}</p>
                  <p className="text-sm capitalize text-neutral-600">
                    {qr.platform}
                    {qr.label ? ` · ${qr.label}` : ""}
                  </p>
                </div>
                <AdminReasonAction
                  label="Remove QR"
                  endpoint={`/api/admin/payment-qrs/${qr.id}/remove`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}