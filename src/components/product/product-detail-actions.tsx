"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  validateProductPublishable,
  type ProductChannelPublishInput,
} from "@/lib/product/product-validation";

import type { ProductCapacityUi } from "@/components/product/product-editor";

type Props = {
  productId: string;
  status: "draft" | "active" | "paused";
  canDelete: boolean;
  publishSnapshot: ProductChannelPublishInput;
  capacity?: ProductCapacityUi;
};

export function ProductDetailActions({
  productId,
  status,
  canDelete,
  publishSnapshot,
  capacity,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const publishValidation = useMemo(
    () => validateProductPublishable(publishSnapshot),
    [publishSnapshot],
  );
  const atCap = capacity?.atActiveCap === true;
  const canPublish = publishValidation.ok && !atCap;
  const canUnpause = !atCap;

  async function publishDraft() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publish: true }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setError(json.error ?? "Could not publish product");
    } else {
      router.refresh();
    }
    setBusy(false);
  }

  async function togglePause() {
    setBusy(true);
    setError(null);
    const next = status === "active" ? "paused" : "active";
    const res = await fetch(`/api/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setError(json.error ?? "Could not update status");
    } else {
      router.refresh();
    }
    setBusy(false);
  }

  async function deleteProduct() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Could not delete product");
      setBusy(false);
      return;
    }
    router.push("/producer/products");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2 border-t border-neutral-200 pt-4">
      {status === "draft" ? (
        <>
          <button
            type="button"
            disabled={busy || !canPublish}
            className="min-h-11 rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-60"
            onClick={() => void publishDraft()}
          >
            Publish product
          </button>
          {!canPublish && atCap && capacity ? (
            <p className="text-sm text-neutral-600">
              Active listing limit reached ({capacity.activeCount}/
              {capacity.activeLimit}). Pause another product or contact us to
              upgrade.
            </p>
          ) : !canPublish && !publishValidation.ok ? (
            <p className="text-sm text-neutral-600">
              {publishValidation.error}. Open Edit to add a price, trade, or bid
              before publishing.
            </p>
          ) : (
            <p className="text-sm text-neutral-600">
              Or open Edit to change details before publishing.
            </p>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={busy || (status === "paused" && !canUnpause)}
            className="min-h-11 rounded-md border border-neutral-200 bg-white text-sm font-semibold text-neutral-900 disabled:opacity-60"
            onClick={() => void togglePause()}
          >
            {status === "active" ? "Pause product" : "Unpause product"}
          </button>
          {status === "paused" && atCap && capacity ? (
            <p className="text-sm text-neutral-600">
              Active listing limit reached ({capacity.activeCount}/
              {capacity.activeLimit}). Pause another product or contact us to
              upgrade.
            </p>
          ) : null}
        </>
      )}
      {canDelete ? (
        confirmDelete ? (
          <div className="flex flex-col gap-2 rounded-md border border-danger/30 bg-white p-3">
            <p className="text-sm text-neutral-700">
              Delete this product permanently?
            </p>
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-md bg-danger text-sm font-semibold text-white"
              onClick={() => void deleteProduct()}
            >
              Yes, delete
            </button>
            <button
              type="button"
              className="min-h-11 text-sm text-neutral-700"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="min-h-11 text-sm font-semibold text-danger"
            onClick={() => setConfirmDelete(true)}
          >
            Delete product
          </button>
        )
      ) : (
        <p className="text-sm text-neutral-500">
          Cancel active batches before deleting.
        </p>
      )}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}