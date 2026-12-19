"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import type { AdminProducerPlanRow } from "@/lib/admin/producer-plans/queries";
import { validateAdminReason } from "@/lib/admin/user-management/validate";
import {
  focusFirstFormFieldError,
  parseApiValidationErrors,
  type ApiErrorBody,
} from "@/lib/validation/api-field-errors";

import { AdminReasonAction } from "./admin-reason-action";

function statusBadge(status: AdminProducerPlanRow["listStatus"]) {
  switch (status) {
    case "paid":
      return "bg-success/15 text-success";
    case "expired":
      return "bg-danger/15 text-danger";
    default:
      return "bg-neutral-100 text-neutral-700";
  }
}

function formatPlanDate(value: Date | null): string {
  if (!value) return "—";
  return value.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function SponsorThroughAction({ producerId }: { producerId: string }) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sponsorThrough, setSponsorThrough] = useState("");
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
      const response = await fetch(
        `/api/admin/producer-plans/${producerId}/sponsor-through`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason, sponsorThrough }),
        },
      );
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
      setSponsorThrough("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        className="min-h-11 rounded-md border border-neutral-300 px-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Cancel" : "Set sponsor-through"}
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
            Sponsor visible through date
            <input
              type="date"
              value={sponsorThrough}
              onChange={(e) => setSponsorThrough(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm font-medium text-neutral-800">
            Reason (required)
            <textarea
              data-field="reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setReasonError(null);
              }}
              rows={2}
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
            disabled={submitting || !sponsorThrough}
            className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void submit()}
          >
            {submitting ? "Saving…" : "Confirm"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function PaidThroughAction({ producerId }: { producerId: string }) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [paidThrough, setPaidThrough] = useState("");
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
      const response = await fetch(
        `/api/admin/producer-plans/${producerId}/paid-through`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason, paidThrough }),
        },
      );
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
      setPaidThrough("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        className="min-h-11 rounded-md border border-neutral-300 px-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Cancel" : "Set paid-through"}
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
            Paid through date
            <input
              type="date"
              value={paidThrough}
              onChange={(e) => setPaidThrough(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm font-medium text-neutral-800">
            Reason (required)
            <textarea
              data-field="reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setReasonError(null);
              }}
              rows={2}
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
            disabled={submitting || !paidThrough}
            className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void submit()}
          >
            {submitting ? "Saving…" : "Confirm"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function AdminProducerPlansView({
  rows,
  filter,
}: {
  rows: AdminProducerPlanRow[];
  filter: string;
}) {
  const activeFilter =
    filter === "past-due" ||
    filter === "expiring" ||
    filter === "over-free-cap" ?
      filter
    : "all";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "All"],
            ["past-due", "Past due"],
            ["expiring", "Expiring soon"],
            ["over-free-cap", "Over free cap"],
          ] as const
        ).map(([value, label]) => (
          <Link
            key={value}
            href={
              value === "all" ?
                "/admin/subscriptions"
              : `/admin/subscriptions?filter=${value}`
            }
            className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
              activeFilter === value ?
                "bg-primary text-white"
              : "border border-neutral-300 bg-neutral-50 text-neutral-800"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-neutral-600">No producers match this filter.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li
              key={row.producerId}
              className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link
                    href={`/admin/users/${row.producerId}`}
                    className="text-base font-semibold text-neutral-900"
                  >
                    {row.displayName}
                  </Link>
                  <p className="text-sm text-neutral-600">{row.email}</p>
                  <p className="mt-2 text-sm text-neutral-800">
                    Stored tier:{" "}
                    <span className="font-medium capitalize">{row.tier}</span> ·
                    Effective:{" "}
                    <span className="font-medium capitalize">
                      {row.effectiveTier}
                    </span>{" "}
                    · Elevated limits:{" "}
                    {row.hasElevatedProducerLimits ? "Yes" : "No"} · Active:{" "}
                    {row.activeCount} / {row.activeLimit} · Paid through:{" "}
                    {formatPlanDate(row.paidThrough)} · Sponsor through:{" "}
                    {formatPlanDate(row.sponsorThrough)}
                  </p>
                  {row.overFreeLimitWithoutElevation ? (
                    <p
                      className="mt-1 text-sm font-medium text-danger"
                      role="status"
                    >
                      Over free active cap ({row.activeCount} /{" "}
                      {row.freeActiveLimit}) without elevation — follow up.
                    </p>
                  ) : null}
                  {row.notes ? (
                    <p className="mt-1 text-sm text-neutral-600">Notes: {row.notes}</p>
                  ) : null}
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${statusBadge(row.listStatus)}`}
                >
                  {row.listStatus}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <SponsorThroughAction producerId={row.producerId} />
                <PaidThroughAction producerId={row.producerId} />
                <AdminReasonAction
                  label="Set tier to paid"
                  endpoint={`/api/admin/producer-plans/${row.producerId}/tier-paid`}
                  variant="secondary"
                />
                <AdminReasonAction
                  label="Set tier to free"
                  endpoint={`/api/admin/producer-plans/${row.producerId}/tier-free`}
                  variant="danger"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}