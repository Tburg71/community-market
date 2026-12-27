"use client";

import { useCallback, useEffect, useState } from "react";

import { MtoPickupDatePicker } from "@/components/member/mto-pickup-date-picker";
import type {
  OrderDetailDto,
  OrderEditContextDto,
} from "@/lib/order/order-detail-types";

type Props = {
  orderRef: string;
  edit: OrderEditContextDto;
  onSaved: (order: OrderDetailDto) => void;
  onCancel: () => void;
};

export function OrderEditPanel({ orderRef, edit, onSaved, onCancel }: Props) {
  const [quantity, setQuantity] = useState(edit.quantity);
  const [memberNote, setMemberNote] = useState(edit.memberNote ?? "");
  const [pickupLocalDate, setPickupLocalDate] = useState(
    edit.mto?.pickupLocalDate ?? "",
  );
  const [offeringBatchId, setOfferingBatchId] = useState(
    edit.mto?.offeringBatchId ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxQty = edit.maxQuantity ?? 999;
  const minQty = 1;

  useEffect(() => {
    setQuantity(edit.quantity);
    setMemberNote(edit.memberNote ?? "");
    setPickupLocalDate(edit.mto?.pickupLocalDate ?? "");
    setOfferingBatchId(edit.mto?.offeringBatchId ?? "");
  }, [edit]);

  const save = useCallback(async () => {
    setError(null);
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {};
      if (edit.kind !== "note_only" && quantity !== edit.quantity) {
        body.quantity = quantity;
      }
      const trimmedNote = memberNote.trim();
      const priorNote = (edit.memberNote ?? "").trim();
      if (trimmedNote !== priorNote) {
        body.memberNote = trimmedNote.length > 0 ? trimmedNote : null;
      }
      if (edit.kind === "mto" && edit.mto) {
        if (pickupLocalDate && pickupLocalDate !== edit.mto.pickupLocalDate) {
          body.pickupLocalDate = pickupLocalDate;
        }
        if (
          offeringBatchId &&
          offeringBatchId !== edit.mto.offeringBatchId &&
          edit.mto.rovingSiblings.length > 0
        ) {
          body.offeringBatchId = offeringBatchId;
        }
      }

      const res = await fetch(`/api/orders/${orderRef}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        order?: OrderDetailDto;
      };
      if (!res.ok) {
        setError(payload.error ?? "Could not save changes.");
        return;
      }
      if (payload.order) {
        onSaved(payload.order);
      }
    } catch {
      setError("Could not save changes.");
    } finally {
      setSubmitting(false);
    }
  }, [
    edit,
    memberNote,
    offeringBatchId,
    onSaved,
    orderRef,
    pickupLocalDate,
    quantity,
  ]);

  const showQty = edit.kind === "batch" || edit.kind === "mto";
  const siblings = edit.mto?.rovingSiblings ?? [];

  return (
    <section className="flex flex-col gap-4 rounded-md border border-primary/30 bg-primary/5 p-4">
      <h2 className="text-sm font-semibold text-neutral-900">Edit order</h2>

      {showQty ? (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold tracking-wide text-neutral-500">
            QUANTITY
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-md border border-neutral-200 bg-white text-lg font-semibold"
              aria-label="Decrease quantity"
              disabled={quantity <= minQty || submitting}
              onClick={() => setQuantity((q) => Math.max(minQty, q - 1))}
            >
              −
            </button>
            <span className="min-w-8 text-center text-base font-semibold">
              {quantity}
            </span>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-md border border-neutral-200 bg-white text-lg font-semibold"
              aria-label="Increase quantity"
              disabled={
                submitting || (edit.maxQuantity != null && quantity >= maxQty)
              }
              onClick={() =>
                setQuantity((q) =>
                  edit.maxQuantity != null
                    ? Math.min(maxQty, q + 1)
                    : Math.min(999, q + 1),
                )
              }
            >
              +
            </button>
          </div>
        </div>
      ) : null}

      {edit.kind === "mto" && edit.mto ? (
        <>
          <MtoPickupDatePicker
            offeringBatchId={offeringBatchId || edit.mto.offeringBatchId}
            quantity={quantity}
            selectedDate={pickupLocalDate || null}
            excludeOrderId={orderRef}
            onSelectedDateChange={(date) => setPickupLocalDate(date ?? "")}
          />
          {siblings.length > 0 ? (
            <div className="flex flex-col gap-2">
              <label
                htmlFor="order-edit-pickup-location"
                className="text-xs font-bold tracking-wide text-neutral-500"
              >
                PICKUP LOCATION
              </label>
              <select
                id="order-edit-pickup-location"
                className="min-h-11 rounded-md border border-neutral-200 bg-white px-3 text-sm"
                value={offeringBatchId || edit.mto.offeringBatchId}
                disabled={submitting}
                onChange={(e) => setOfferingBatchId(e.target.value)}
              >
                {siblings.map((row) => (
                  <option key={row.offeringBatchId} value={row.offeringBatchId}>
                    {row.locationLabel?.trim() || "Pickup location"}
                    {row.isCurrent ? " (current)" : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </>
      ) : null}

      <div className="flex flex-col gap-2">
        <label
          htmlFor="order-edit-note"
          className="text-xs font-bold tracking-wide text-neutral-500"
        >
          NOTE TO PRODUCER
        </label>
        <textarea
          id="order-edit-note"
          rows={3}
          className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm"
          value={memberNote}
          disabled={submitting}
          onChange={(e) => setMemberNote(e.target.value)}
          placeholder="Optional note"
        />
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={submitting}
          className="flex h-11 flex-1 items-center justify-center rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-60"
          onClick={() => void save()}
        >
          {submitting ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          disabled={submitting}
          className="flex h-11 flex-1 items-center justify-center rounded-md border border-neutral-200 bg-white text-sm font-semibold text-neutral-900"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </section>
  );
}