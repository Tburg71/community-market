import type { AdminPaymentQrRow } from "@/lib/admin/override/queries";

import { AdminReasonAction } from "./admin-reason-action";

export function AdminPaymentQrsSection({ qrs }: { qrs: AdminPaymentQrRow[] }) {
  if (qrs.length === 0) {
    return (
      <p className="text-sm text-neutral-600">No active payment QR codes.</p>
    );
  }

  return (
    <ul className="space-y-3">
      {qrs.map((qr) => (
        <li
          key={qr.id}
          className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-neutral-200 p-3"
        >
          <div>
            <p className="text-sm font-medium capitalize text-neutral-900">
              {qr.platform}
              {qr.label ? ` · ${qr.label}` : ""}
            </p>
            <p className="text-xs text-neutral-500">ID {qr.id}</p>
          </div>
          <AdminReasonAction
            label="Remove QR"
            endpoint={`/api/admin/payment-qrs/${qr.id}/remove`}
          />
        </li>
      ))}
    </ul>
  );
}