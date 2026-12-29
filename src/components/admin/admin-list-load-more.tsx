import Link from "next/link";

export function AdminListLoadMore({
  basePath,
  nextCursor,
  status,
}: {
  basePath: "/admin/feedback" | "/admin/disputes" | "/admin/problem-reports";
  nextCursor: string | null;
  status?: string;
}) {
  if (!nextCursor) return null;

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  params.set("cursor", nextCursor);
  const href = `${basePath}?${params.toString()}`;

  return (
    <div className="flex justify-center pt-2">
      <Link
        href={href}
        className="inline-flex min-h-11 items-center justify-center rounded-md border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-800 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-tint/30"
      >
        Load more
      </Link>
    </div>
  );
}