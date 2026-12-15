"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AdminProblemReportListItem } from "@/lib/admin/problem-reports/queries";

const STATUS_OPTIONS: AdminProblemReportListItem["status"][] = [
  "open",
  "investigating",
  "resolved",
  "closed",
];

const STATUS_CLASS: Record<AdminProblemReportListItem["status"], string> = {
  open: "bg-neutral-100 text-neutral-800",
  investigating: "bg-[#E8F1FF] text-[#0B4F9E]",
  resolved: "bg-[#E6F6EC] text-[#0B6B3A]",
  closed: "bg-neutral-200 text-neutral-700",
};

function ProblemReportRow({ item }: { item: AdminProblemReportListItem }) {
  const router = useRouter();
  const [status, setStatus] = useState(item.status);
  const [statusReason, setStatusReason] = useState("");
  const [adminNote, setAdminNote] = useState(item.adminNote ?? "");
  const [noteReason, setNoteReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"status" | "note" | null>(null);

  async function saveStatus() {
    setSubmitting("status");
    setError(null);
    try {
      const response = await fetch(`/api/admin/problem-reports/${item.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reason: statusReason }),
      });
      const body: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? "Could not update status");
        return;
      }
      setStatusReason("");
      router.refresh();
    } finally {
      setSubmitting(null);
    }
  }

  async function saveAdminNote() {
    setSubmitting("note");
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/problem-reports/${item.id}/admin-note`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adminNote, reason: noteReason }),
        },
      );
      const body: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? "Could not update admin note");
        return;
      }
      setNoteReason("");
      router.refresh();
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <li className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-neutral-900">{item.title}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">
            {item.description}
          </p>
          <p className="mt-2 text-xs text-neutral-500">
            Submitted{" "}
            {new Date(item.createdAt).toLocaleString()} · Updated{" "}
            {new Date(item.updatedAt).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-neutral-600">
            <Link
              href={`/admin/users/${item.submitter.id}`}
              className="font-semibold text-primary"
            >
              {item.submitter.displayName}
            </Link>{" "}
            ({item.submitter.email})
          </p>
          {item.pageUrl ? (
            <p className="mt-1 break-all text-xs text-neutral-600">
              Page:{" "}
              <a
                href={item.pageUrl}
                className="text-primary underline"
                target="_blank"
                rel="noreferrer"
              >
                {item.pageUrl}
              </a>
            </p>
          ) : null}
          {item.userAgent ? (
            <p className="mt-1 break-all text-xs text-neutral-500">
              User agent: {item.userAgent}
            </p>
          ) : null}
          {item.screenshot ? (
            <div className="mt-3">
              <p className="text-xs font-semibold text-neutral-700">Screenshot</p>
              <a
                href={item.screenshot.viewUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-2 text-sm text-primary"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.screenshot.thumbUrl}
                  alt="Report screenshot thumbnail"
                  className="h-20 w-20 rounded-md border border-neutral-200 object-cover"
                />
                <span className="font-semibold underline">Open full image</span>
              </a>
            </div>
          ) : null}
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_CLASS[item.status]}`}
        >
          {item.status.replace("_", " ")}
        </span>
      </div>

      {error ? (
        <p className="mt-3 text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-4 space-y-4 border-t border-neutral-100 pt-4">
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-neutral-900">
            Change status
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as AdminProblemReportListItem["status"])
              }
              className="mt-1 min-h-11 w-full rounded-md border border-neutral-300 px-3 text-sm"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-neutral-800">
            Reason (required)
            <textarea
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={submitting === "status" || statusReason.trim().length < 3}
            className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void saveStatus()}
          >
            {submitting === "status" ? "Saving…" : "Update status"}
          </button>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-neutral-900">
            Internal admin note
            <textarea
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm font-medium text-neutral-800">
            Reason for note change (required)
            <textarea
              value={noteReason}
              onChange={(e) => setNoteReason(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={submitting === "note" || noteReason.trim().length < 3}
            className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold text-neutral-800 disabled:opacity-50"
            onClick={() => void saveAdminNote()}
          >
            {submitting === "note" ? "Saving…" : "Save admin note"}
          </button>
        </div>
      </div>
    </li>
  );
}

export function AdminProblemReportsManagement({
  items,
}: {
  items: AdminProblemReportListItem[];
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No problem reports match this filter.
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <ProblemReportRow key={item.id} item={item} />
      ))}
    </ul>
  );
}