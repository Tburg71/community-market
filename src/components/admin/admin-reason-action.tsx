"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { validateAdminReason } from "@/lib/admin/user-management/validate";
import {
  focusFirstFormFieldError,
  parseApiValidationErrors,
  type ApiErrorBody,
} from "@/lib/validation/api-field-errors";

type Props = {
  label: string;
  endpoint: string;
  payload?: Record<string, unknown>;
  variant?: "danger" | "secondary";
  disabled?: boolean;
  disabledReason?: string;
  redirectOnSuccess?: string;
};

export function AdminReasonAction({
  label,
  endpoint,
  payload = {},
  variant = "danger",
  disabled,
  disabledReason,
  redirectOnSuccess,
}: Props) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function submit() {
    const reasonMessage = validateAdminReason(reason);
    if (reasonMessage) {
      setReasonError(reasonMessage);
      setFormError(null);
      requestAnimationFrame(() => {
        focusFirstFormFieldError(panelRef.current, { reason: reasonMessage }, [
          "reason",
        ]);
      });
      return;
    }

    setSubmitting(true);
    setReasonError(null);
    setFormError(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, ...payload }),
      });
      const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
      if (!response.ok) {
        const parsed = parseApiValidationErrors(body);
        if (parsed.fieldErrors.reason) {
          setReasonError(parsed.fieldErrors.reason);
          requestAnimationFrame(() => {
            focusFirstFormFieldError(panelRef.current, parsed.fieldErrors, [
              "reason",
            ]);
          });
        } else {
          setFormError(parsed.formError ?? "Action failed");
        }
        return;
      }
      setOpen(false);
      setReason("");
      if (redirectOnSuccess) {
        router.push(redirectOnSuccess);
      } else {
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const buttonClass =
    variant === "danger" ?
      "border-danger text-danger hover:bg-danger/5"
    : "border-neutral-300 text-neutral-800 hover:bg-neutral-50";

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        className={`min-h-11 rounded-md border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${buttonClass}`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Cancel" : label}
      </button>
      {open ? (
        <div
          ref={panelRef}
          className="space-y-2 rounded-md border border-neutral-200 bg-neutral-50 p-3"
        >
          {formError ? (
            <p className="text-sm font-medium text-danger" role="alert">
              {formError}
            </p>
          ) : null}
          <label className="block text-sm font-medium text-neutral-800">
            Reason (required)
            <textarea
              data-field="reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setReasonError(null);
              }}
              rows={3}
              aria-invalid={reasonError ? true : undefined}
              className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${
                reasonError ? "border-danger" : "border-neutral-300"
              }`}
            />
            {reasonError ? (
              <p className="mt-1 text-sm text-danger" role="alert">
                {reasonError}
              </p>
            ) : null}
          </label>
          <button
            type="button"
            disabled={submitting}
            className="min-h-11 rounded-md bg-danger px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void submit()}
          >
            {submitting ? "Saving…" : "Confirm"}
          </button>
        </div>
      ) : null}
    </div>
  );
}