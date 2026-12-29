"use client";

import { Star, X } from "lucide-react";
import { useState } from "react";

import { useModalA11y } from "@/lib/a11y/use-modal-a11y";
import type { OrderTrustRatingStateDto } from "@/lib/trust/trust-rating-types";

function StarPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (score: number) => void;
}) {
  return (
    <div className="flex justify-center gap-2" role="radiogroup" aria-label="Score">
      {[1, 2, 3, 4, 5].map((score) => (
        <button
          key={score}
          type="button"
          role="radio"
          aria-checked={value === score}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-md"
          onClick={() => onChange(score)}
        >
          <Star
            className={`h-8 w-8 ${
              score <= value
                ? "fill-primary text-primary"
                : "fill-none text-neutral-300"
            }`}
            aria-hidden
          />
        </button>
      ))}
    </div>
  );
}

function StarsReadonly({ score }: { score: number }) {
  return (
    <div className="flex justify-center gap-1" aria-label={`${score} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          className={`h-6 w-6 ${
            s <= score ? "fill-primary text-primary" : "fill-none text-neutral-300"
          }`}
          aria-hidden
        />
      ))}
    </div>
  );
}

export function OrderTrustRatingSection({
  trustRating,
  submitUrl,
  onUpdated,
}: {
  trustRating: OrderTrustRatingStateDto;
  submitUrl: string;
  onUpdated: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ratingPanelRef = useModalA11y({
    open: modalOpen,
    onClose: () => setModalOpen(false),
    closeDisabled: submitting,
  });

  if (!trustRating.eligible) {
    return null;
  }

  const onSubmit = async () => {
    if (score < 1) {
      setError("Choose a score from 1 to 5.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(submitUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score,
          feedbackText: feedback.trim() ? feedback.trim() : null,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Could not submit rating.");
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      setSubmitting(false);
      await onUpdated();
    } catch {
      setError("Could not submit rating.");
      setSubmitting(false);
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-md border border-neutral-200 bg-white p-4">
      <h2 className="text-xs font-bold tracking-wide text-neutral-500">
        YOUR EXPERIENCE
      </h2>

      {trustRating.myRating ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-neutral-900">Your rating</p>
          <StarsReadonly score={trustRating.myRating.score} />
          {trustRating.myRating.feedbackText ? (
            <p className="text-sm text-neutral-700">
              &ldquo;{trustRating.myRating.feedbackText}&rdquo;
            </p>
          ) : null}
        </div>
      ) : trustRating.canSubmit ? (
        <button
          type="button"
          className="flex h-11 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-white"
          onClick={() => setModalOpen(true)}
        >
          Rate your experience
        </button>
      ) : null}

      {trustRating.myRating && !trustRating.revealed ? (
        <p className="text-sm text-neutral-600">
          Waiting for {trustRating.counterpartyDisplayName} to submit their rating.
          You&rsquo;ll both see feedback when you&rsquo;ve both rated or the window
          closes.
        </p>
      ) : null}

      {trustRating.revealed && trustRating.counterpartyRating ? (
        <div className="flex flex-col gap-2 border-t border-neutral-100 pt-3">
          <p className="text-sm font-medium text-neutral-900">
            {trustRating.counterpartyDisplayName}&rsquo;s rating
          </p>
          <StarsReadonly score={trustRating.counterpartyRating.score} />
          {trustRating.counterpartyRating.feedbackText ? (
            <p className="text-sm text-neutral-700">
              &ldquo;{trustRating.counterpartyRating.feedbackText}&rdquo;
            </p>
          ) : (
            <p className="text-sm text-neutral-500">No written feedback.</p>
          )}
        </div>
      ) : null}

      {trustRating.windowOpen && trustRating.windowClosesAt ? (
        <p className="text-xs text-neutral-500">
          Rating window open until{" "}
          {new Intl.DateTimeFormat("en-US", {
            month: "short",
            day: "numeric",
          }).format(new Date(trustRating.windowClosesAt))}
          .
        </p>
      ) : null}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close rating dialog"
            onClick={() => {
              if (!submitting) setModalOpen(false);
            }}
          />
          <div
            ref={ratingPanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rate-counterparty-title"
            className="relative z-10 w-full max-w-lg rounded-lg bg-white p-6 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <h3
                id="rate-counterparty-title"
                className="text-base font-semibold text-neutral-900"
              >
                Rate your experience
              </h3>
              <button
                type="button"
                className="min-h-11 min-w-11 rounded-md text-neutral-600"
                aria-label="Close"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
              >
                <X className="mx-auto h-5 w-5" aria-hidden />
              </button>
            </div>
            <p className="mt-2 text-sm text-neutral-600">
              Your feedback is private and shown only to{" "}
              {trustRating.counterpartyDisplayName} after you both submit.
            </p>
            <div className="mt-4">
              <StarPicker value={score} onChange={setScore} />
            </div>
            <label className="mt-4 block text-sm font-medium text-neutral-900">
              Private feedback (optional)
              <textarea
                className="mt-1 min-h-24 w-full rounded-md border border-neutral-200 p-3 text-sm text-neutral-900"
                maxLength={1000}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              />
            </label>
            {error ? (
              <p className="mt-2 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              disabled={submitting}
              className="mt-4 flex h-11 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-60"
              onClick={() => void onSubmit()}
            >
              {submitting ? "Submitting…" : "Submit rating"}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}