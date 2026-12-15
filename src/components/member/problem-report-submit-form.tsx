"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  PROBLEM_REPORT_BUG_NOTE,
  PROBLEM_REPORT_DESCRIPTION_HINT,
  PROBLEM_REPORT_SCREENSHOT_HINT,
  PROBLEM_REPORT_TITLE_MAX_LENGTH,
} from "@/lib/problem-reports/constants";
import { resizeImageFileForUpload } from "@/lib/media/client-image-resize";

export function ProblemReportSubmitForm({ initialPageUrl }: { initialPageUrl: string }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pageUrl, setPageUrl] = useState(initialPageUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState<string | null>(
    null,
  );
  const [screenshotUploadId, setScreenshotUploadId] = useState<string | null>(
    null,
  );
  const [screenshotUploading, setScreenshotUploading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && pageUrl.length === 0) {
      setPageUrl(window.location.href);
    }
  }, [pageUrl.length]);

  async function uploadScreenshot(file: File) {
    setScreenshotUploading(true);
    setError(null);
    try {
      const resized = await resizeImageFileForUpload(file);
      const initRes = await fetch("/api/media/uploads/problem-report-screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: "image/webp",
          bytes: resized.size,
        }),
      });
      const initJson = (await initRes.json()) as {
        error?: string;
        upload?: { id: string; uploadUrl: string };
      };
      if (!initRes.ok) {
        throw new Error(initJson.error ?? "Could not start screenshot upload");
      }
      const upload = initJson.upload;
      if (!upload) throw new Error("Missing upload payload");

      const putRes = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: resized,
      });
      if (!putRes.ok) {
        throw new Error("Upload failed");
      }

      const completeRes = await fetch(
        `/api/media/uploads/${upload.id}/complete`,
        { method: "POST" },
      );
      const completeJson = (await completeRes.json()) as { error?: string };
      if (!completeRes.ok) {
        throw new Error(completeJson.error ?? "Processing failed");
      }

      if (screenshotPreviewUrl) URL.revokeObjectURL(screenshotPreviewUrl);
      setScreenshotPreviewUrl(URL.createObjectURL(resized));
      setScreenshotUploadId(upload.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Screenshot upload failed");
    } finally {
      setScreenshotUploading(false);
    }
  }

  function removeScreenshot() {
    if (screenshotPreviewUrl) URL.revokeObjectURL(screenshotPreviewUrl);
    setScreenshotPreviewUrl(null);
    setScreenshotUploadId(null);
  }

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
        screenshotMediaUploadId: screenshotUploadId,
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

        <div>
          <p className="text-sm font-semibold text-neutral-900">
            Screenshot (optional)
          </p>
          <p className="mt-1 text-xs text-neutral-600">
            {PROBLEM_REPORT_SCREENSHOT_HINT}
          </p>
          {screenshotPreviewUrl ? (
            <div className="mt-2 flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={screenshotPreviewUrl}
                alt="Screenshot preview"
                className="h-24 w-24 rounded-md border border-neutral-200 object-cover"
              />
              <button
                type="button"
                onClick={removeScreenshot}
                className="min-h-11 text-sm font-semibold text-danger"
              >
                Remove
              </button>
            </div>
          ) : (
            <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-dashed border-neutral-300 px-3 text-sm font-semibold text-primary">
              {screenshotUploading ? "Uploading…" : "Add screenshot"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={screenshotUploading || pending}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void uploadScreenshot(file);
                }}
              />
            </label>
          )}
        </div>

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
          disabled={pending || screenshotUploading}
          onClick={() => void submit()}
          className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Submitting…" : "Submit report"}
        </button>
      </div>
    </div>
  );
}