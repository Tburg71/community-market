"use client";

import { useEffect, useId, useRef, useState } from "react";

type Mode = "as_confirmed" | "different_amount";

type Props = {
  open: boolean;
  title: string;
  confirmedTotalLabel: string;
  initialMode?: Mode;
  initialAmountDollars?: string;
  initialNotes?: string;
  submitting?: boolean;
  submitLabel?: string;
  onSubmit: (payload: {
    mode: Mode;
    amountCents: number | null;
    settledNotes: string | null;
  }) => void;
  onCancel: () => void;
};

export function SettledAmountDialog({
  open,
  title,
  confirmedTotalLabel,
  initialMode = "as_confirmed",
  initialAmountDollars = "",
  initialNotes = "",
  submitting = false,
  submitLabel = "Confirm",
  onSubmit,
  onCancel,
}: Props) {
  const titleId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [amountDollars, setAmountDollars] = useState(initialAmountDollars);
  const [notes, setNotes] = useState(initialNotes);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setAmountDollars(initialAmountDollars);
    setNotes(initialNotes);
    setError(null);
    confirmRef.current?.focus();
  }, [open, initialMode, initialAmountDollars, initialNotes]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  const onConfirm = () => {
    if (mode === "as_confirmed") {
      onSubmit({ mode, amountCents: null, settledNotes: null });
      return;
    }
    const parsed = Number.parseFloat(amountDollars);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError("Enter a valid amount.");
      return;
    }
    const cents = Math.round(parsed * 100);
    onSubmit({
      mode,
      amountCents: cents,
      settledNotes: notes.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        disabled={submitting}
        onClick={submitting ? undefined : onCancel}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-lg rounded-t-lg bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.12)] sm:rounded-lg"
      >
        <h3 id={titleId} className="text-base font-semibold text-neutral-900">
          {title}
        </h3>
        <p className="mt-2 text-sm text-neutral-600">
          Record what was settled offline for your records. Members do not see
          this amount.
        </p>

        <fieldset className="mt-4 flex flex-col gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-neutral-200 px-3 py-2">
            <input
              type="radio"
              name="settled-mode"
              checked={mode === "as_confirmed"}
              onChange={() => {
                setMode("as_confirmed");
                setError(null);
              }}
            />
            <span className="text-sm text-neutral-900">
              As confirmed ({confirmedTotalLabel})
            </span>
          </label>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-neutral-200 px-3 py-2">
            <input
              type="radio"
              name="settled-mode"
              className="mt-1"
              checked={mode === "different_amount"}
              onChange={() => setMode("different_amount")}
            />
            <span className="flex flex-1 flex-col gap-2 text-sm text-neutral-900">
              Different amount
              {mode === "different_amount" ? (
                <>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="min-h-11 rounded-md border border-neutral-200 px-3"
                    value={amountDollars}
                    onChange={(e) => {
                      setAmountDollars(e.target.value);
                      setError(null);
                    }}
                  />
                  <textarea
                    rows={2}
                    placeholder="Optional notes"
                    className="rounded-md border border-neutral-200 px-3 py-2 text-sm"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </>
              ) : null}
            </span>
          </label>
        </fieldset>

        {error ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            ref={confirmRef}
            type="button"
            disabled={submitting}
            className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60"
            onClick={onConfirm}
          >
            {submitting ? "Working…" : submitLabel}
          </button>
          <button
            type="button"
            disabled={submitting}
            className="min-h-11 rounded-md border border-primary px-4 text-sm font-semibold text-primary disabled:opacity-60"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}