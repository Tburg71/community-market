"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AdminFeedbackListItem } from "@/lib/admin/feedback/queries";

const STATUS_OPTIONS: AdminFeedbackListItem["status"][] = [
  "open",
  "planned",
  "in_progress",
  "done",
  "declined",
];

const STATUS_CLASS: Record<AdminFeedbackListItem["status"], string> = {
  open: "bg-neutral-100 text-neutral-800",
  planned: "bg-[#E8F1FF] text-[#0B4F9E]",
  in_progress: "bg-[#E8F1FF] text-[#0B4F9E]",
  done: "bg-[#E6F6EC] text-[#0B6B3A]",
  declined: "bg-[#FDECEC] text-danger",
};

type FeedbackRowProps = {
  item: AdminFeedbackListItem;
};

function FeedbackRow({ item }: FeedbackRowProps) {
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
      const response = await fetch(`/api/admin/feedback/${item.id}/status`, {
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
      const response = await fetch(`/api/admin/feedback/${item.id}/admin-note`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote, reason: noteReason }),
      });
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
          {item.description ? (
            <p className="mt-1 text-sm text-neutral-700">{item.description}</p>
          ) : null}
          <p className="mt-2 text-xs text-neutral-500">
            Score {item.score} · Updated{" "}
            {new Date(item.updatedAt).toLocaleString()}
          </p>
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
                setStatus(e.target.value as AdminFeedbackListItem["status"])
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
            Admin note (visible to members)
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

export function AdminFeedbackManagement({
  items,
}: {
  items: AdminFeedbackListItem[];
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No feedback items match this filter. Feedback cannot be deleted; mark
        declined with a note instead.
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <FeedbackRow key={item.id} item={item} />
      ))}
    </ul>
  );
}