"use client";

import Image from "next/image";
import { Copy, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import type {
  SupportModalPublicDto,
  SupportPaymentQrDto,
} from "@/lib/support/support-modal-service";
import { SUPPORT_NO_FOUNDER_QRS_MESSAGE } from "@/lib/support/funding-display";

type Props = {
  data: SupportModalPublicDto;
  open: boolean;
  onClose: () => void;
};

function FundingProgressBar({
  progressPercent,
  label,
}: {
  progressPercent: number;
  label: string;
}) {
  return (
    <div className="mt-2">
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-neutral-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progressPercent)}
        aria-label={label}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
}

function PaymentQrLightbox({
  qr,
  qrDisclaimer,
  onClose,
}: {
  qr: SupportPaymentQrDto;
  qrDisclaimer: string | null;
  onClose: () => void;
}) {
  const [toast, setToast] = useState<string | null>(null);

  const onCopyHandle = useCallback(async (handle: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      setToast("Copied");
      window.setTimeout(() => setToast(null), 2000);
    } catch {
      setToast("Could not copy");
      window.setTimeout(() => setToast(null), 2000);
    }
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close QR code"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-lg bg-white p-6"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-neutral-900">
            {qr.platformLabel}
          </h3>
          <button
            type="button"
            className="min-h-11 min-w-11 rounded-md text-neutral-600"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="mx-auto h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="relative mx-auto mt-4 aspect-square w-full max-w-xs">
          <Image
            src={qr.qrImageUrl}
            alt={`${qr.platformLabel} payment QR code`}
            fill
            className="object-contain"
            sizes="320px"
          />
        </div>
        {qr.handle ? (
          <div className="mt-4 flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-sm text-neutral-900">
              {qr.handle}
            </p>
            <button
              type="button"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-neutral-200"
              aria-label={`Copy ${qr.platformLabel} handle`}
              onClick={() => void onCopyHandle(qr.handle ?? "")}
            >
              <Copy className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ) : null}
        {qrDisclaimer ? (
          <p className="mt-4 text-xs text-neutral-600">{qrDisclaimer}</p>
        ) : null}
        {toast ? (
          <div
            className="fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-md bg-neutral-900 px-4 py-2 text-sm text-white shadow-lg"
            role="status"
          >
            {toast}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function SupportCommunityModal({ data, open, onClose }: Props) {
  const [qrModal, setQrModal] = useState<SupportPaymentQrDto | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQrModal(null);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (qrModal) setQrModal(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, qrModal]);

  const onCopyHandle = useCallback(async (qr: SupportPaymentQrDto) => {
    if (!qr.handle) return;
    try {
      await navigator.clipboard.writeText(qr.handle);
      setToast("Copied");
      window.setTimeout(() => setToast(null), 2000);
    } catch {
      setToast("Could not copy");
      window.setTimeout(() => setToast(null), 2000);
    }
  }, []);

  if (!open) return null;

  const funding = data.funding.enabled ? data.funding : null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
        <button
          type="button"
          className="absolute inset-0 bg-black/40"
          aria-label="Close support modal"
          onClick={onClose}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-modal-title"
          className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-xl bg-white p-6 shadow-[var(--shadow-card)] sm:rounded-lg"
        >
          <div className="flex justify-end">
            <button
              type="button"
              className="-mr-2 min-h-11 min-w-11 rounded-md text-neutral-600"
              aria-label="Close"
              onClick={onClose}
            >
              <X className="mx-auto h-5 w-5" aria-hidden />
            </button>
          </div>

          <h1
            id="support-modal-title"
            className="text-xl font-semibold text-neutral-900"
          >
            Support the community
          </h1>

          <p className="mt-3 whitespace-pre-wrap text-sm text-neutral-700">
            {data.bodyText}
          </p>

          {funding ? (
            <section
              className="mt-5 rounded-md border border-neutral-200 bg-neutral-50 p-4"
              aria-labelledby="support-funding-heading"
            >
              <h2
                id="support-funding-heading"
                className="text-xs font-semibold uppercase tracking-wide text-neutral-600"
              >
                Funding goal
              </h2>
              <p className="mt-2 text-sm font-medium text-neutral-900">
                {funding.modalSummaryLine}
              </p>
              <p className="mt-1 text-sm text-neutral-700">{funding.goalLine}</p>
              <p className="text-sm text-neutral-700">{funding.raisedLine}</p>
              {funding.progressPercent !== null ? (
                <FundingProgressBar
                  progressPercent={funding.progressPercent}
                  label={funding.modalSummaryLine}
                />
              ) : null}
            </section>
          ) : null}

          <section className="mt-6 flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-600">
              Pay the founder
            </h2>
            {data.paymentQrs.length > 0 ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {data.paymentQrs.map((qr) => (
                    <div
                      key={qr.id}
                      className="flex min-w-[8.5rem] flex-col gap-2 rounded-md border border-neutral-200 bg-white p-3"
                    >
                      <button
                        type="button"
                        className="min-h-11 rounded-md bg-primary-tint text-sm font-semibold text-neutral-900"
                        aria-label={`Show ${qr.platformLabel} QR code`}
                        onClick={() => setQrModal(qr)}
                      >
                        {qr.platformLabel}
                      </button>
                      {qr.handle ? (
                        <div className="flex items-center gap-1">
                          <p className="min-w-0 flex-1 truncate text-xs text-neutral-800">
                            {qr.handle}
                          </p>
                          <button
                            type="button"
                            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border border-neutral-200"
                            aria-label={`Copy ${qr.platformLabel} handle`}
                            onClick={() => void onCopyHandle(qr)}
                          >
                            <Copy className="h-4 w-4" aria-hidden />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
                {data.qrDisclaimer ? (
                  <p className="text-xs text-neutral-600">{data.qrDisclaimer}</p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-neutral-700">
                {SUPPORT_NO_FOUNDER_QRS_MESSAGE}
              </p>
            )}
          </section>

          <p className="mt-6 text-xs text-neutral-600">
            {data.contributionDisclaimer}
          </p>

          <button
            type="button"
            className="mt-6 flex h-11 w-full items-center justify-center rounded-md border border-neutral-200 bg-white text-sm font-semibold text-neutral-900"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>

      {qrModal ? (
        <PaymentQrLightbox
          qr={qrModal}
          qrDisclaimer={data.qrDisclaimer}
          onClose={() => setQrModal(null)}
        />
      ) : null}

      {toast ? (
        <div
          className="fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-md bg-neutral-900 px-4 py-2 text-sm text-white shadow-lg"
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </>
  );
}