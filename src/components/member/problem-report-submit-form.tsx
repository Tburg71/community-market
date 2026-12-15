"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  PROBLEM_REPORT_BUG_NOTE,
  PROBLEM_REPORT_DESCRIPTION_HINT,
  PROBLEM_REPORT_TITLE_MAX_LENGTH,
} from "@/lib/problem-reports/constants";

export function ProblemReportSubmitForm({ initialPageUrl }: { initialPageUrl: string }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pageUrl, setPageUrl] = useState(initialPageUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && pageUrl.length === 0) {
      setPageUrl(window.location.href);
    }
  }, [pageUrl.length]);

  async function submit() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/problem-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        pageUrl: pageUrl.trim().length > 0 ? pageUrl : null,
      }),
    });
    setPending(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
        details?: { fieldErrors?: { title?: string[]; description?: string[] } };
      } | null;
      const fieldError =
        body?.details?.fieldErrors?.title?.[0] ??
        body?.details?.fieldErrors?.description?.[0];
      setError(fieldError ?? body?.error ?? "Could not submit report.");
      return;
    }
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="space-y-4 px-4 py-8">
        <h2 className="text-lg font-semibold text-neutral-900">Thank you</h2>
        <p className="text-sm text-neutral-700">
          We received your report. The team may follow up using your account
          email if we need more detail. You won&apos;t get an SMS for this.
        </p>
        <Link
          href="/settings"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary"
        >
          Back to Settings
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col pb-28">
      <div className="space-y-4 px-4 py-4">
        <p className="rounded-md bg-neutral-100 px-3 py-3 text-sm text-neutral-800">
          {PROBLEM_REPORT_BUG_NOTE}
        </p>

        <label className="block text-sm font-semibold text-neutral-900">
          Summary *
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={PROBLEM_REPORT_TITLE_MAX_LENGTH}
            className="mt-1 min-h-11 w-full rounded-md border border-neutral-300 px-3 text-sm font-normal"
            autoComplete="off"
          />
        </label>
        <p className="text-xs text-neutral-600">
          A short title. Max {PROBLEM_REPORT_TITLE_MAX_LENGTH} characters.
        </p>

        <label className="block text-sm font-semibold text-neutral-900">
          What happened? *
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={7}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm font-normal"
          />
        </label>
        <p className="text-xs text-neutral-600">{PROBLEM_REPORT_DESCRIPTION_HINT}</p>

        <label className="block text-sm font-semibold text-neutral-900">
          Page URL (optional)
          <input
            value={pageUrl}
            onChange={(e) => setPageUrl(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-neutral-300 px-3 text-sm font-normal"
            autoComplete="off"
          />
        </label>

        <p className="text-sm text-neutral-700">
          Ideas and features belong on the{" "}
          <Link href="/feedback/new" className="font-semibold text-primary">
            Feedback board
          </Link>
          .
        </p>

        {error ? (
          <p className="text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <div className="fixed bottom-16 left-0 right-0 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => void submit()}
          className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Submitting…" : "Submit report"}
        </button>
      </div>
    </div>
  );
}