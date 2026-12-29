"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  FEEDBACK_PLATFORM_NOTE,
  FEEDBACK_TITLE_MAX_LENGTH,
} from "@/lib/feedback/constants";

export function FeedbackSubmitForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: description.trim().length > 0 ? description : null,
      }),
    });
    setPending(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
        details?: { fieldErrors?: { title?: string[] } };
      } | null;
      const titleError = body?.details?.fieldErrors?.title?.[0];
      setError(titleError ?? body?.error ?? "Could not submit feedback.");
      return;
    }
    router.push("/feedback?submitted=1");
    router.refresh();
  }

  return (
    <div className="flex flex-col pb-28">
      <div className="space-y-4 px-4 py-4">
        <p className="rounded-md bg-neutral-100 px-3 py-3 text-sm text-neutral-800">
          {FEEDBACK_PLATFORM_NOTE}
        </p>

        <label className="block text-sm font-semibold text-neutral-900">
          Title *
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={FEEDBACK_TITLE_MAX_LENGTH}
            className="mt-1 min-h-11 w-full rounded-md border border-neutral-300 px-3 text-sm font-normal"
            autoComplete="off"
          />
        </label>
        <p className="text-xs text-neutral-600">
          A short summary. Max {FEEDBACK_TITLE_MAX_LENGTH} characters.
        </p>

        <label className="block text-sm font-semibold text-neutral-900">
          Description (optional)
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm font-normal"
          />
        </label>
        <p className="text-xs text-neutral-600">What would you like to see?</p>

        <p className="text-sm text-neutral-700">
          Tip: If you&apos;re looking for a specific product, try{" "}
          <Link href="/settings/keywords" className="font-semibold text-primary">
            keyword alerts
          </Link>{" "}
          instead.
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
          {pending ? "Submitting…" : "Submit"}
        </button>
      </div>
    </div>
  );
}