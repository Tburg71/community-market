"use client";

import { useId, useRef } from "react";

import { useModalA11y } from "@/lib/a11y/use-modal-a11y";

type Props = {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  submitting?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmationDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  submitting = false,
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const panelRef = useModalA11y({
    open,
    onClose: onCancel,
    closeDisabled: submitting,
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        disabled={submitting}
        onClick={submitting ? undefined : onCancel}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-sm rounded-lg bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
      >
        <h3 id={titleId} className="text-base font-semibold text-neutral-900">
          {title}
        </h3>
        <p className="mt-3 text-sm text-neutral-600">{body}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
          <button
            ref={confirmRef}
            type="button"
            disabled={submitting}
            className={
              destructive
                ? "min-h-11 rounded-md bg-danger px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                : "min-h-11 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            }
            onClick={onConfirm}
          >
            {submitting ? "Working…" : confirmLabel}
          </button>
          <button
            type="button"
            disabled={submitting}
            className="min-h-11 rounded-md border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}