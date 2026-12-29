"use client";

import Image from "next/image";
import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { resizeImageFileForUpload } from "@/lib/media/client-image-resize";
import type { PaymentQrSettingsDto } from "@/lib/payment-qr/service";

const PLATFORMS = [
  { value: "venmo", label: "Venmo" },
  { value: "cashapp", label: "Cash App" },
  { value: "paypal", label: "PayPal" },
  { value: "monero", label: "Monero" },
  { value: "bitcoin", label: "Bitcoin" },
  { value: "other", label: "Other" },
] as const;

type PlatformValue = (typeof PLATFORMS)[number]["value"];

export function PaymentQrSettingsView() {
  const [qrs, setQrs] = useState<PaymentQrSettingsDto[]>([]);
  const [maxQrs, setMaxQrs] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [platform, setPlatform] = useState<PlatformValue>("venmo");
  const [label, setLabel] = useState("");
  const [handle, setHandle] = useState("");
  const [note, setNote] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PaymentQrSettingsDto | null>(
    null,
  );

  const load = useCallback(async () => {
    const res = await fetch("/api/settings/qr");
    if (!res.ok) {
      setError("Could not load payment QR codes.");
      setLoading(false);
      return;
    }
    const data = (await res.json()) as {
      qrs: PaymentQrSettingsDto[];
      maxQrs: number;
    };
    setQrs(data.qrs);
    setMaxQrs(data.maxQrs);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setPlatform("venmo");
    setLabel("");
    setHandle("");
    setNote("");
    setPreviewUrl(null);
    setUploadId(null);
    setError(null);
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const resized = await resizeImageFileForUpload(file);
      const initRes = await fetch("/api/media/uploads/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: "image/webp",
          bytes: resized.size,
        }),
      });
      const initJson = (await initRes.json()) as {
        error?: string;
        upload?: { id: string; uploadUrl: string };
      };
      if (!initRes.ok) {
        throw new Error(initJson.error ?? "Could not start upload");
      }
      const upload = initJson.upload;
      if (!upload) throw new Error("Missing upload payload");

      const putRes = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: resized,
      });
      if (!putRes.ok) {
        throw new Error("Upload failed");
      }

      const completeRes = await fetch(
        `/api/media/uploads/${upload.id}/complete`,
        { method: "POST" },
      );
      const completeJson = (await completeRes.json()) as { error?: string };
      if (!completeRes.ok) {
        throw new Error(completeJson.error ?? "Processing failed");
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(resized));
      setUploadId(upload.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const saveQr = async () => {
    if (!uploadId) {
      setError("Upload a QR image first.");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await fetch("/api/settings/qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mediaUploadId: uploadId,
        platform,
        label: label || null,
        handle: handle || null,
        note: note || null,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(body?.error ?? "Could not save QR code.");
      return;
    }
    setSheetOpen(false);
    resetForm();
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/settings/qr/${deleteTarget.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setError("Could not remove QR code.");
      setDeleteTarget(null);
      return;
    }
    setDeleteTarget(null);
    await load();
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading payment QR codes…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-24">
      <p className="text-sm text-neutral-700">
        Upload QR codes for the payment apps you accept. Buyers see these on
        order detail once an order is ready for pickup or delivery.
      </p>
      <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-800">
        <p className="font-semibold text-neutral-900">How to get a QR code</p>
        <p className="mt-1">
          Open your payment app (Venmo, Cash App, PayPal, Monero, or Bitcoin
          wallet), find the receive or QR code screen, then save or screenshot
          it and upload it here.
        </p>
      </div>

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div>
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-center rounded-md bg-primary font-semibold text-white disabled:opacity-50"
          disabled={qrs.length >= maxQrs}
          onClick={() => {
            resetForm();
            setSheetOpen(true);
          }}
        >
          {qrs.length >= maxQrs ? "Maximum QR codes reached" : "+ New QR code"}
        </button>
      </div>

      {qrs.length === 0 ? (
        <p className="text-sm text-neutral-700">No QR codes yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {qrs.map((qr) => (
            <li
              key={qr.id}
              className="flex gap-3 rounded-md border border-neutral-200 bg-white p-3"
            >
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border border-neutral-200">
                <Image
                  src={qr.qrImageUrl}
                  alt=""
                  fill
                  className="object-contain"
                  sizes="64px"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-neutral-900">{qr.platformLabel}</p>
                {qr.label ? (
                  <p className="text-sm text-neutral-700">{qr.label}</p>
                ) : null}
                {qr.handle ? (
                  <p className="truncate text-sm text-neutral-600">{qr.handle}</p>
                ) : null}
                {qr.note ? (
                  <p className="text-sm text-neutral-600">{qr.note}</p>
                ) : null}
              </div>
              <button
                type="button"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-neutral-200 text-neutral-700"
                aria-label={`Remove ${qr.platformLabel} QR code`}
                onClick={() => setDeleteTarget(qr)}
              >
                <Trash2 className="h-5 w-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-neutral-600">
        {qrs.length} of {maxQrs} max
      </p>

      {sheetOpen ? (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close"
            onClick={() => {
              setSheetOpen(false);
              resetForm();
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-qr-new-title"
            className="relative z-10 max-h-[92vh] overflow-y-auto rounded-t-lg bg-white p-4 pb-8"
          >
            <h2
              id="payment-qr-new-title"
              className="text-lg font-semibold text-neutral-900"
            >
              Add QR code
            </h2>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold text-neutral-900">
                Platform
              </legend>
              <div className="mt-2 flex flex-col gap-2">
                {PLATFORMS.map((option) => (
                  <label
                    key={option.value}
                    className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
                  >
                    <input
                      type="radio"
                      name="qr-platform"
                      value={option.value}
                      checked={platform === option.value}
                      onChange={() => setPlatform(option.value)}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-4">
              <label
                htmlFor="qr-image"
                className="block text-sm font-semibold text-neutral-900"
              >
                QR image
              </label>
              <input
                id="qr-image"
                type="file"
                accept="image/*"
                className="mt-2 block w-full text-sm"
                disabled={uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadImage(file);
                }}
              />
              {uploading ? (
                <p className="mt-1 text-sm text-neutral-600">Processing…</p>
              ) : null}
              {previewUrl ? (
                <div className="relative mx-auto mt-3 aspect-square w-full max-w-xs">
                  <Image
                    src={previewUrl}
                    alt="QR preview"
                    fill
                    className="object-contain"
                    sizes="320px"
                  />
                </div>
              ) : null}
            </div>
            <div className="mt-4">
              <label
                htmlFor="qr-handle"
                className="block text-sm font-semibold text-neutral-900"
              >
                Handle (optional)
              </label>
              <input
                id="qr-handle"
                type="text"
                maxLength={100}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className="mt-1 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
                placeholder="@username"
              />
            </div>
            <div className="mt-4">
              <label
                htmlFor="qr-label"
                className="block text-sm font-semibold text-neutral-900"
              >
                Label (optional)
              </label>
              <input
                id="qr-label"
                type="text"
                maxLength={120}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="mt-1 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-4">
              <label
                htmlFor="qr-note"
                className="block text-sm font-semibold text-neutral-900"
              >
                Note (optional)
              </label>
              <textarea
                id="qr-note"
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              className="mt-6 flex min-h-11 w-full items-center justify-center rounded-md bg-primary font-semibold text-white disabled:opacity-50"
              disabled={saving || uploading || !uploadId}
              onClick={() => void saveQr()}
            >
              {saving ? "Saving…" : "Save QR code"}
            </button>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close"
            onClick={() => setDeleteTarget(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-sm rounded-lg bg-white p-4"
          >
            <p className="text-sm text-neutral-900">
              Remove this {deleteTarget.platformLabel} QR code? Buyers will no
              longer see it on new orders.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="min-h-11 flex-1 rounded-md border border-neutral-200 font-semibold"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="min-h-11 flex-1 rounded-md bg-danger font-semibold text-white"
                onClick={() => void confirmDelete()}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}