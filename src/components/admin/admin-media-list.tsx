"use client";

import {
  AdminLoadMoreFooter,
  formatAdminLoadMoreCountHint,
} from "@/components/admin/admin-load-more";
import { useAdminCursorList } from "@/components/admin/use-admin-cursor-list";
import type {
  AdminMediaProductRow,
  AdminPaymentQrRow,
} from "@/lib/admin/override/queries";

import {
  AdminPaymentQrThumbnail,
  AdminProductMediaThumbnail,
} from "./admin-media-thumbnail";
import { AdminReasonAction } from "./admin-reason-action";

export function AdminMediaList({
  initialProductMedia,
  initialProductNextCursor,
  initialProductTotalCount,
  initialPaymentQrs,
  initialPaymentNextCursor,
  initialPaymentTotalCount,
}: {
  initialProductMedia: AdminMediaProductRow[];
  initialProductNextCursor: string | null;
  initialProductTotalCount: number;
  initialPaymentQrs: AdminPaymentQrRow[];
  initialPaymentNextCursor: string | null;
  initialPaymentTotalCount: number;
}) {
  const productList = useAdminCursorList<
    AdminMediaProductRow,
    AdminMediaProductRow
  >({
    listKey: "items",
    initialItems: initialProductMedia,
    initialNextCursor: initialProductNextCursor,
    initialTotalCount: initialProductTotalCount,
    resetKey: "product",
    buildUrl: (cursor) =>
      `/api/admin/media?${new URLSearchParams({ kind: "product", cursor }).toString()}`,
    deserialize: (item) => item,
    errorMessage: "Could not load more product media. Try again.",
  });

  const paymentList = useAdminCursorList<AdminPaymentQrRow, AdminPaymentQrRow>({
    listKey: "items",
    initialItems: initialPaymentQrs,
    initialNextCursor: initialPaymentNextCursor,
    initialTotalCount: initialPaymentTotalCount,
    resetKey: "payment",
    buildUrl: (cursor) =>
      `/api/admin/media?${new URLSearchParams({ kind: "payment", cursor }).toString()}`,
    deserialize: (item) => item,
    errorMessage: "Could not load more payment QR codes. Try again.",
  });

  const productHint = formatAdminLoadMoreCountHint(
    productList.items.length,
    productList.totalCount,
    "item",
    "items",
  );
  const paymentHint = formatAdminLoadMoreCountHint(
    paymentList.items.length,
    paymentList.totalCount,
    "QR code",
    "QR codes",
  );

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Product media
        </h2>
        {productList.items.length === 0 ? (
          <p className="text-sm text-neutral-600">No product media.</p>
        ) : (
          <>
            <ul className="space-y-3">
              {productList.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
                >
                  <AdminProductMediaThumbnail
                    kind={item.kind}
                    url={item.url}
                    posterUrl={item.posterUrl}
                    alt={`${item.productName} ${item.kind}`}
                    className="h-20 w-20 rounded-md object-cover"
                  />
                  <div className="min-w-0 flex-1">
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
            <AdminLoadMoreFooter
              countHint={productHint}
              nextCursor={productList.nextCursor}
              loadingMore={productList.loadingMore}
              loadMoreError={productList.loadMoreError}
              onLoadMore={productList.loadMore}
            />
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Payment QR codes
        </h2>
        {paymentList.items.length === 0 ? (
          <p className="text-sm text-neutral-600">No active QR codes.</p>
        ) : (
          <>
            <ul className="space-y-3">
              {paymentList.items.map((qr) => (
                <li
                  key={qr.id}
                  className="flex flex-wrap items-start gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
                >
                  <AdminPaymentQrThumbnail
                    qrImageUrl={qr.qrImageUrl}
                    alt={`${qr.personName} ${qr.platform} payment QR`}
                    className="h-20 w-20 rounded-md border border-neutral-200 object-cover"
                  />
                  <div className="min-w-0 flex-1">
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
            <AdminLoadMoreFooter
              countHint={paymentHint}
              nextCursor={paymentList.nextCursor}
              loadingMore={paymentList.loadingMore}
              loadMoreError={paymentList.loadMoreError}
              onLoadMore={paymentList.loadMore}
            />
          </>
        )}
      </section>
    </div>
  );
}