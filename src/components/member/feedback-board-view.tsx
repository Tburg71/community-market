"use client";

import { ChevronUp } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  appendFeedbackBoardPage,
  buildFeedbackBoardQuery,
  FEEDBACK_BOARD_PAGE_SIZE,
  feedbackBoardHasMorePage,
} from "@/lib/feedback/board-pagination";

type FeedbackStatus =
  | "open"
  | "planned"
  | "in_progress"
  | "done"
  | "declined";

type FeedbackItem = {
  id: string;
  title: string;
  description: string | null;
  status: FeedbackStatus;
  score: number;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  viewerHasVoted: boolean;
  viewerCanEdit: boolean;
  viewerCanDelete: boolean;
};

const STATUS_FILTER_OPTIONS: Array<{ value: "all" | FeedbackStatus; label: string }> =
  [
    { value: "all", label: "All" },
    { value: "open", label: "Open" },
    { value: "planned", label: "Planned" },
    { value: "in_progress", label: "In progress" },
    { value: "done", label: "Done" },
    { value: "declined", label: "Declined" },
  ];

const STATUS_CLASS: Record<FeedbackStatus, string> = {
  open: "bg-neutral-100 text-neutral-800",
  planned: "bg-[#E8F1FF] text-[#0B4F9E]",
  in_progress: "bg-[#E8F1FF] text-[#0B4F9E]",
  done: "bg-[#E6F6EC] text-[#0B6B3A]",
  declined: "bg-neutral-100 text-neutral-400",
};

function formatBoardDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function descriptionSnippet(text: string | null): string | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (trimmed.length <= 120) return trimmed;
  return `${trimmed.slice(0, 117)}…`;
}

type FeedbackCardProps = {
  item: FeedbackItem;
  expanded: boolean;
  onToggleExpand: () => void;
  onVoteToggle: (item: FeedbackItem) => void;
  onDelete: (id: string) => void;
  onSaveEdit: (id: string, title: string, description: string) => void;
  voting: boolean;
};

function FeedbackCard({
  item,
  expanded,
  onToggleExpand,
  onVoteToggle,
  onDelete,
  onSaveEdit,
  voting,
}: FeedbackCardProps) {
  const declined = item.status === "declined";
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(item.title);
  const [editDescription, setEditDescription] = useState(item.description ?? "");
  const [cardError, setCardError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const voted = item.viewerHasVoted;
  const voteButtonClass = voted
    ? "border-primary bg-primary/10 text-primary"
    : "border-neutral-200 bg-white text-neutral-700";

  async function saveEdit() {
    setSaving(true);
    setCardError(null);
    const res = await fetch(`/api/feedback/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        description: editDescription.trim().length > 0 ? editDescription : null,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setCardError(body?.error ?? "Could not save changes.");
      return;
    }
    setEditing(false);
    onSaveEdit(item.id, editTitle, editDescription);
  }

  return (
    <article
      className={`rounded-lg border border-neutral-200 bg-white p-4 shadow-sm ${
        declined ? "opacity-60" : ""
      }`}
    >
      <div className="flex gap-3">
        <button
          type="button"
          disabled={declined || voting}
          onClick={() => onVoteToggle(item)}
          aria-label={`Upvote ${item.title}`}
          aria-pressed={voted}
          className={`flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center rounded-md border text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${voteButtonClass}`}
        >
          <ChevronUp className="h-5 w-5" strokeWidth={2.5} aria-hidden />
          <span>{item.score}</span>
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            role="button"
            onClick={onToggleExpand}
            className="w-full text-left"
          >
            <p className="font-semibold text-neutral-900">{item.title}</p>
            {!expanded && item.description ? (
              <p className="mt-1 text-sm text-neutral-600">
                {descriptionSnippet(item.description)}
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`rounded-full px-2 py-0.5 font-semibold capitalize ${STATUS_CLASS[item.status]}`}
              >
                {item.status.replace("_", " ")}
              </span>
              <span className="text-neutral-500">{formatBoardDate(item.createdAt)}</span>
            </div>
          </button>

          {expanded ? (
            <div className="mt-3 space-y-3 border-t border-neutral-100 pt-3">
              {editing ? (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-neutral-900">
                    Title
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      maxLength={140}
                      className="mt-1 min-h-11 w-full rounded-md border border-neutral-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-neutral-900">
                    Description
                    <textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      rows={4}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveEdit()}
                      className="min-h-11 flex-1 rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false);
                        setEditTitle(item.title);
                        setEditDescription(item.description ?? "");
                      }}
                      className="min-h-11 flex-1 rounded-md border border-neutral-300 text-sm font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {item.description ? (
                    <p className="whitespace-pre-wrap text-sm text-neutral-700">
                      {item.description}
                    </p>
                  ) : null}
                  {item.adminNote ? (
                    <p className="rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
                      <span className="font-semibold">Team note: </span>
                      {item.adminNote}
                    </p>
                  ) : null}
                  {item.viewerCanEdit ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="min-h-11 rounded-md border border-danger/40 px-4 text-sm font-semibold text-danger"
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </>
              )}
              {cardError ? (
                <p className="text-sm font-medium text-danger" role="alert">
                  {cardError}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function FeedbackBoardView() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | FeedbackStatus>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [votingId, setVotingId] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (offset: number): Promise<FeedbackItem[] | null> => {
      const query = buildFeedbackBoardQuery({
        status: statusFilter === "all" ? undefined : statusFilter,
        limit: FEEDBACK_BOARD_PAGE_SIZE,
        offset,
      });
      const res = await fetch(`/api/feedback?${query}`);
      if (!res.ok) return null;
      const data = (await res.json()) as { items: FeedbackItem[] };
      return data.items;
    },
    [statusFilter],
  );

  const loadInitial = useCallback(async () => {
    setError(null);
    const page = await fetchPage(0);
    if (page === null) {
      setError("Could not load feedback.");
      setItems([]);
      setHasMore(false);
      setLoading(false);
      return;
    }
    setItems(page);
    setHasMore(feedbackBoardHasMorePage(page.length));
    setLoading(false);
  }, [fetchPage]);

  useEffect(() => {
    setLoading(true);
    setHasMore(false);
    void loadInitial();
  }, [loadInitial]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError(null);
    const page = await fetchPage(items.length);
    setLoadingMore(false);
    if (page === null) {
      setToast("Could not load more suggestions.");
      return;
    }
    setItems((prev) => appendFeedbackBoardPage(prev, page));
    setHasMore(feedbackBoardHasMorePage(page.length));
  }

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [items]);

  async function toggleVote(item: FeedbackItem) {
    if (item.status === "declined") return;

    const removing = item.viewerHasVoted;
    const previousScore = item.score;
    const nextScore = removing ? previousScore - 1 : previousScore + 1;

    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id
          ? { ...row, score: nextScore, viewerHasVoted: !removing }
          : row,
      ),
    );
    setVotingId(item.id);
    setToast(null);

    const res = await fetch(`/api/feedback/${item.id}/vote`, {
      method: removing ? "DELETE" : "POST",
    });
    setVotingId(null);

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                score: previousScore,
                viewerHasVoted: removing,
              }
            : row,
        ),
      );
      const message = body?.error ?? "Could not update vote.";
      setToast(message);
      return;
    }

    const body = (await res.json()) as { score: number; viewerHasVoted: boolean };
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id
          ? { ...row, score: body.score, viewerHasVoted: body.viewerHasVoted }
          : row,
      ),
    );
  }

  async function deleteItem(id: string) {
    const res = await fetch(`/api/feedback/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setToast(body?.error ?? "Could not delete suggestion.");
      return;
    }
    setItems((prev) => prev.filter((row) => row.id !== id));
    if (expandedId === id) setExpandedId(null);
  }

  function applyLocalEdit(id: string, title: string, description: string) {
    setItems((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              title,
              description: description.trim().length > 0 ? description : null,
            }
          : row,
      ),
    );
  }

  return (
    <div className="flex flex-col pb-24">
      <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="font-semibold text-neutral-700" htmlFor="feedback-filter">
            Filter
          </label>
          <select
            id="feedback-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | FeedbackStatus)
            }
            className="min-h-11 rounded-md border border-neutral-300 px-3"
          >
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <Link
          href="/feedback/new"
          className="flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
        >
          + New
        </Link>
      </div>

      {toast ? (
        <p
          className="mx-4 mt-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {toast}
        </p>
      ) : null}

      {loading ? (
        <p className="px-4 py-8 text-sm text-neutral-600">Loading…</p>
      ) : error ? (
        <p className="px-4 py-8 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : sortedItems.length === 0 ? (
        <div className="px-4 py-12 text-center">
          <p className="text-sm font-semibold text-neutral-900">No suggestions yet.</p>
          <p className="mt-1 text-sm text-neutral-600">
            Be the first to suggest an improvement.
          </p>
          <Link
            href="/feedback/new"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-white"
          >
            Suggest
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-3 px-4 py-4">
            {sortedItems.map((item) => (
              <li key={item.id}>
                <FeedbackCard
                  item={item}
                  expanded={expandedId === item.id}
                  onToggleExpand={() =>
                    setExpandedId((current) => (current === item.id ? null : item.id))
                  }
                  onVoteToggle={(row) => void toggleVote(row)}
                  onDelete={(id) => void deleteItem(id)}
                  onSaveEdit={applyLocalEdit}
                  voting={votingId === item.id}
                />
              </li>
            ))}
          </ul>
          {hasMore ? (
            <div className="px-4 pb-4">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore()}
                className="flex min-h-11 w-full items-center justify-center rounded-md border border-neutral-300 bg-white text-sm font-semibold text-neutral-900 disabled:opacity-60"
              >
                {loadingMore ? "Loading…" : "Load more"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}