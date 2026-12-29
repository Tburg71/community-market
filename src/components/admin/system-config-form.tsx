"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { validateAdminReason } from "@/lib/admin/user-management/validate";
import type { FounderSystemConfig } from "@/lib/system-config/founder-fields";
import {
  focusFirstFormFieldError,
  parseApiValidationErrors,
  type ApiErrorBody,
} from "@/lib/validation/api-field-errors";

function centsToDollars(cents: number): string {
  return (cents / 100).toFixed(2);
}

function dollarsToCents(value: string): number {
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

type FormState = FounderSystemConfig & { reason: string };

type FieldErrors = Record<string, string>;

const FIELD_FOCUS_ORDER: string[] = [
  "homeBannerText",
  "supportModalText",
  "supportFundingTargetCents",
  "supportFundingRaisedCents",
  "supportFundingPeriodLabel",
  "inviteCode",
  "feedbackVoteDailyLimit",
  "keywordRateLimitPerDay",
  "keywordDigestThreshold",
  "mediaFreeMaxImages",
  "mediaFreeMaxVideos",
  "mediaFreeMaxVideoSeconds",
  "mediaPaidMaxImages",
  "mediaPaidMaxVideos",
  "mediaPaidMaxVideoSeconds",
  "producerFreeMaxActiveProducts",
  "producerPaidMaxActiveProducts",
  "producerFreeMaxBatchesPerProduct",
  "producerPaidMaxBatchesPerProduct",
  "auctionConfirmWindowHoursDefault",
  "auctionMinConfirmWindowHours",
  "auctionBidMinimumCents",
  "cartHoldMinutes",
  "orderAutoConfirmDays",
  "maxQrsPerPerson",
  "bidCollusionThresholdWins",
  "bidCollusionThresholdCancellations",
  "queueCancelFlagThreshold",
  "queueCancelFlagWindowDays",
  "otpMaxPerHourPerPhone",
  "otpMaxAttemptsPerCode",
  "trustRatingWindowDays",
  "trustBadgeEstablishedMinWeighted",
  "trustBadgeTrustedMinWeighted",
  "trustBadgeEstablishedMinAverage",
  "trustBadgeTrustedMinAverage",
  "trustBadgeNewMaxWeighted",
  "reason",
];

function fieldBorderClass(error?: string): string {
  return error ? "border-danger" : "border-neutral-300";
}

export function SystemConfigForm({ initial }: { initial: FounderSystemConfig }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState<FormState>({ ...initial, reason: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  function clearFieldError(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    clearFieldError(String(key));
    setFormError(null);
    setSuccess(false);
  }

  function applyValidationErrors(nextFieldErrors: FieldErrors) {
    setFieldErrors(nextFieldErrors);
    setFormError(null);
    requestAnimationFrame(() => {
      focusFirstFormFieldError(formRef.current, nextFieldErrors, FIELD_FOCUS_ORDER);
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSuccess(false);

    const reasonMessage = validateAdminReason(form.reason);
    if (reasonMessage) {
      applyValidationErrors({ reason: reasonMessage });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = (await response.json().catch(() => ({}))) as ApiErrorBody;
      if (!response.ok) {
        const { formError: nextFormError, fieldErrors: nextFieldErrors } =
          parseApiValidationErrors(payload);
        if (Object.keys(nextFieldErrors).length > 0) {
          applyValidationErrors(nextFieldErrors);
        } else {
          setFieldErrors({});
          setFormError(nextFormError ?? "Save failed");
        }
        return;
      }
      setFieldErrors({});
      setSuccess(true);
      setForm((prev) => ({ ...prev, reason: "" }));
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const numberField = (
    label: string,
    key: keyof FounderSystemConfig,
    min = 0,
  ) => (
    <label className="block text-sm font-medium text-neutral-800">
      {label}
      <input
        type="number"
        min={min}
        data-field={key}
        value={form[key] as number}
        onChange={(e) =>
          setField(key, Number.parseInt(e.target.value, 10) as FormState[typeof key])
        }
        aria-invalid={fieldErrors[key] ? true : undefined}
        aria-describedby={fieldErrors[key] ? `${key}-error` : undefined}
        className={`mt-1 w-full min-h-11 rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors[key])}`}
      />
      {fieldErrors[key] ? (
        <p id={`${key}-error`} className="mt-1 text-sm text-danger" role="alert">
          {fieldErrors[key]}
        </p>
      ) : null}
    </label>
  );

  return (
    <form
      ref={formRef}
      onSubmit={(e) => void submit(e)}
      className="max-w-2xl space-y-8"
    >
      {formError ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {formError}
        </p>
      ) : null}
      {success ? (
        <p className="text-sm font-medium text-success">Settings saved.</p>
      ) : null}

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Home
        </h2>
        <label className="block text-sm font-medium text-neutral-800">
          Home banner text
          <textarea
            data-field="homeBannerText"
            value={form.homeBannerText}
            onChange={(e) => setField("homeBannerText", e.target.value)}
            rows={2}
            aria-invalid={fieldErrors.homeBannerText ? true : undefined}
            className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors.homeBannerText)}`}
          />
          {fieldErrors.homeBannerText ? (
            <p className="mt-1 text-sm text-danger" role="alert">
              {fieldErrors.homeBannerText}
            </p>
          ) : null}
        </label>
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Support modal
        </h2>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.supportModalEnabled}
            onChange={(e) => setField("supportModalEnabled", e.target.checked)}
          />
          Enabled
        </label>
        <label className="block text-sm font-medium text-neutral-800">
          Text
          <textarea
            data-field="supportModalText"
            value={form.supportModalText}
            onChange={(e) => setField("supportModalText", e.target.value)}
            rows={3}
            className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors.supportModalText)}`}
          />
          {fieldErrors.supportModalText ? (
            <p className="mt-1 text-sm text-danger" role="alert">
              {fieldErrors.supportModalText}
            </p>
          ) : null}
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.supportFundingEnabled}
            onChange={(e) => setField("supportFundingEnabled", e.target.checked)}
          />
          Show funding goal
        </label>
        <label className="block text-sm font-medium text-neutral-800">
          Funding target ($)
          <input
            type="number"
            min={0}
            step="0.01"
            data-field="supportFundingTargetCents"
            value={centsToDollars(form.supportFundingTargetCents)}
            onChange={(e) =>
              setField("supportFundingTargetCents", dollarsToCents(e.target.value))
            }
            className={`mt-1 w-full min-h-11 rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors.supportFundingTargetCents)}`}
          />
          {fieldErrors.supportFundingTargetCents ? (
            <p className="mt-1 text-sm text-danger" role="alert">
              {fieldErrors.supportFundingTargetCents}
            </p>
          ) : null}
        </label>
        <label className="block text-sm font-medium text-neutral-800">
          Raised so far ($)
          <input
            type="number"
            min={0}
            step="0.01"
            data-field="supportFundingRaisedCents"
            value={centsToDollars(form.supportFundingRaisedCents)}
            onChange={(e) =>
              setField("supportFundingRaisedCents", dollarsToCents(e.target.value))
            }
            className={`mt-1 w-full min-h-11 rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors.supportFundingRaisedCents)}`}
          />
          {fieldErrors.supportFundingRaisedCents ? (
            <p className="mt-1 text-sm text-danger" role="alert">
              {fieldErrors.supportFundingRaisedCents}
            </p>
          ) : null}
        </label>
        <label className="block text-sm font-medium text-neutral-800">
          Period label
          <input
            type="text"
            data-field="supportFundingPeriodLabel"
            value={form.supportFundingPeriodLabel}
            onChange={(e) => setField("supportFundingPeriodLabel", e.target.value)}
            className={`mt-1 w-full min-h-11 rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors.supportFundingPeriodLabel)}`}
          />
          {fieldErrors.supportFundingPeriodLabel ? (
            <p className="mt-1 text-sm text-danger" role="alert">
              {fieldErrors.supportFundingPeriodLabel}
            </p>
          ) : null}
        </label>
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Invite code
        </h2>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.inviteCodeRequired}
            onChange={(e) => setField("inviteCodeRequired", e.target.checked)}
          />
          Required
        </label>
        <label className="block text-sm font-medium text-neutral-800">
          Code
          <input
            type="text"
            data-field="inviteCode"
            value={form.inviteCode ?? ""}
            onChange={(e) =>
              setField("inviteCode", e.target.value.trim() || null)
            }
            className={`mt-1 w-full min-h-11 rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors.inviteCode)}`}
          />
          {fieldErrors.inviteCode ? (
            <p className="mt-1 text-sm text-danger" role="alert">
              {fieldErrors.inviteCode}
            </p>
          ) : null}
        </label>
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Notifications & feedback
        </h2>
        {numberField("Feedback votes per day", "feedbackVoteDailyLimit", 1)}
        {numberField("Keyword alerts per day", "keywordRateLimitPerDay", 1)}
        {numberField("Keyword digest threshold", "keywordDigestThreshold", 1)}
      </section>

      <section className="grid gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <h2 className="sm:col-span-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Media caps
        </h2>
        <p className="sm:col-span-2 text-sm text-neutral-600">
          Applies to new uploads only.
        </p>
        {numberField("Free max images", "mediaFreeMaxImages", 1)}
        {numberField("Free max videos", "mediaFreeMaxVideos", 0)}
        {numberField("Free max video seconds", "mediaFreeMaxVideoSeconds", 1)}
        {numberField("Paid max images", "mediaPaidMaxImages", 1)}
        {numberField("Paid max videos", "mediaPaidMaxVideos", 0)}
        {numberField("Paid max video seconds", "mediaPaidMaxVideoSeconds", 1)}
      </section>

      <section className="grid gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <h2 className="sm:col-span-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Producer capacity caps
        </h2>
        {numberField("Free max active products", "producerFreeMaxActiveProducts", 1)}
        {numberField("Elevated max active products", "producerPaidMaxActiveProducts", 1)}
        {numberField(
          "Free max batches per product",
          "producerFreeMaxBatchesPerProduct",
          1,
        )}
        {numberField(
          "Elevated max batches per product",
          "producerPaidMaxBatchesPerProduct",
          1,
        )}
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Auctions
        </h2>
        {numberField("Default confirm window (hours)", "auctionConfirmWindowHoursDefault", 1)}
        {numberField("Minimum confirm window (hours)", "auctionMinConfirmWindowHours", 1)}
        {numberField("Minimum bid increment (¢)", "auctionBidMinimumCents", 1)}
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Orders & QR
        </h2>
        {numberField("Cart hold (minutes)", "cartHoldMinutes", 1)}
        {numberField("Order auto-confirm (days)", "orderAutoConfirmDays", 1)}
        {numberField("Max QR codes per person", "maxQrsPerPerson", 1)}
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Triage thresholds
        </h2>
        {numberField("Bid collusion wins", "bidCollusionThresholdWins", 1)}
        {numberField(
          "Bid collusion cancellations",
          "bidCollusionThresholdCancellations",
          1,
        )}
        {numberField("Queue cancel flag count", "queueCancelFlagThreshold", 1)}
        {numberField("Queue cancel window (days)", "queueCancelFlagWindowDays", 1)}
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          OTP limits
        </h2>
        {numberField("Max OTP per hour per phone", "otpMaxPerHourPerPhone", 1)}
        {numberField("Max attempts per code", "otpMaxAttemptsPerCode", 1)}
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Trust badges
        </h2>
        {numberField("Rating window (days)", "trustRatingWindowDays", 1)}
        {numberField(
          "Established min weighted count",
          "trustBadgeEstablishedMinWeighted",
          0,
        )}
        {numberField("Trusted min weighted count", "trustBadgeTrustedMinWeighted", 0)}
        {numberField(
          "Established min average (tenths)",
          "trustBadgeEstablishedMinAverage",
          1,
        )}
        {numberField("Trusted min average (tenths)", "trustBadgeTrustedMinAverage", 1)}
        {numberField('"New" max weighted', "trustBadgeNewMaxWeighted", 0)}
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <label className="block text-sm font-medium text-neutral-800">
          Reason for this change (required)
          <textarea
            data-field="reason"
            value={form.reason}
            onChange={(e) => setField("reason", e.target.value)}
            rows={3}
            aria-invalid={fieldErrors.reason ? true : undefined}
            aria-describedby={fieldErrors.reason ? "reason-error" : undefined}
            className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${fieldBorderClass(fieldErrors.reason)}`}
          />
          {fieldErrors.reason ? (
            <p id="reason-error" className="mt-1 text-sm text-danger" role="alert">
              {fieldErrors.reason}
            </p>
          ) : null}
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {submitting ? "Saving…" : "Save changes"}
        </button>
      </section>
    </form>
  );
}