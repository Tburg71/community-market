"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { UserDirectoryRow } from "@/lib/admin/user-management/service";

function roleLabels(roles: UserDirectoryRow["roles"]): string[] {
  const labels: string[] = [];
  if (roles.includes("founder")) labels.push("Founder");
  if (roles.includes("admin")) labels.push("Admin");
  if (roles.includes("producer")) labels.push("Producer");
  if (roles.includes("member")) labels.push("Member");
  return labels;
}

type UserDirectoryRowClient = Omit<UserDirectoryRow, "createdAt"> & {
  createdAt: Date;
};

function UserDirectoryListItem({ user }: { user: UserDirectoryRowClient }) {
  return (
    <li>
      <Link
        href={`/admin/users/${user.id}`}
        className="block rounded-lg border border-neutral-200 bg-white p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-tint/30"
      >
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-neutral-900">{user.displayName}</p>
          {roleLabels(user.roles).map((label) => (
            <span
              key={label}
              className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700"
            >
              {label}
            </span>
          ))}
          {user.removed ? (
            <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-600">
              Removed
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-neutral-700">
          {user.email}
          {user.postalCode ? ` · ${user.postalCode}` : ""}
        </p>
        <p className="mt-1 text-xs text-neutral-500">
          Joined{" "}
          {user.createdAt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          {user.orderCountAsMember > 0
            ? ` · ${user.orderCountAsMember} orders`
            : ""}
        </p>
      </Link>
    </li>
  );
}

function usersCountHint(loadedCount: number, totalCount: number): string {
  if (totalCount === 0) return "";
  if (loadedCount >= totalCount) {
    return `Showing ${totalCount} user${totalCount === 1 ? "" : "s"}`;
  }
  return `Showing ${loadedCount} of ${totalCount} users`;
}

export function AdminUsersDirectory({
  initialUsers,
  initialNextCursor,
  totalCount,
  search,
  filter,
  status,
}: {
  initialUsers: UserDirectoryRow[];
  initialNextCursor: string | null;
  totalCount: number;
  search: string;
  filter: string;
  status: string;
}) {
  const [users, setUsers] = useState<UserDirectoryRowClient[]>(() =>
    initialUsers.map((user) => ({ ...user, createdAt: new Date(user.createdAt) })),
  );
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [total, setTotal] = useState(totalCount);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  useEffect(() => {
    setUsers(
      initialUsers.map((user) => ({
        ...user,
        createdAt: new Date(user.createdAt),
      })),
    );
    setNextCursor(initialNextCursor);
    setTotal(totalCount);
    setLoadMoreError(null);
  }, [initialUsers, initialNextCursor, totalCount, search, filter, status]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const params = new URLSearchParams({
        filter,
        status,
        cursor: nextCursor,
      });
      if (search) params.set("q", search);
      const response = await fetch(`/api/admin/users?${params.toString()}`);
      if (!response.ok) {
        throw new Error("Could not load more users");
      }
      const body = (await response.json()) as {
        users: Array<Omit<UserDirectoryRow, "createdAt"> & { createdAt: string }>;
        nextCursor: string | null;
        totalCount: number;
      };
      setUsers((prev) => [
        ...prev,
        ...body.users.map((user) => ({
          ...user,
          createdAt: new Date(user.createdAt),
        })),
      ]);
      setNextCursor(body.nextCursor);
      setTotal(body.totalCount);
    } catch {
      setLoadMoreError("Could not load more users. Try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  const countHint = usersCountHint(users.length, total);

  return (
    <section className="space-y-4">
      <form
        method="get"
        className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
      >
        <label className="block text-sm font-medium text-neutral-800">
          Search
          <input
            name="q"
            type="search"
            defaultValue={search}
            placeholder="Name, email, phone…"
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["members", "Members"],
              ["producers", "Producers"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="submit"
              name="filter"
              value={value}
              className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
                filter === value
                  ? "bg-primary text-white"
                  : "border border-neutral-300 bg-neutral-50 text-neutral-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["active", "Active"],
              ["removed", "Removed"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="submit"
              name="status"
              value={value}
              className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
                status === value
                  ? "bg-neutral-800 text-white"
                  : "border border-neutral-300 bg-neutral-50 text-neutral-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </form>

      {users.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
          No users match your filters.
        </p>
      ) : (
        <>
          {countHint ? (
            <p className="text-sm text-neutral-600" aria-live="polite">
              {countHint}
            </p>
          ) : null}
          <ul className="space-y-3">
            {users.map((user) => (
              <UserDirectoryListItem key={user.id} user={user} />
            ))}
          </ul>
          {nextCursor ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loadingMore}
                className="min-h-11 w-full rounded-md border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 shadow-sm hover:bg-neutral-50 disabled:opacity-60"
              >
                {loadingMore ? "Loading…" : "Load more"}
              </button>
              {loadMoreError ? (
                <p className="text-center text-sm text-red-700" role="alert">
                  {loadMoreError}
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}