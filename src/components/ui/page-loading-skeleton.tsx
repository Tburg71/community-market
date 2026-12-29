/** Reserves layout space during client fetches to limit CLS on member screens. */
export function PageLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-24" role="status" aria-live="polite">
      <div className="h-11 w-full animate-pulse rounded-md bg-neutral-200" />
      <div className="flex gap-2">
        <div className="h-11 w-20 animate-pulse rounded-full bg-neutral-200" />
        <div className="h-11 w-20 animate-pulse rounded-full bg-neutral-200" />
        <div className="h-11 w-20 animate-pulse rounded-full bg-neutral-200" />
      </div>
      <div className="h-11 w-full animate-pulse rounded-md bg-neutral-200" />
      <div className="flex gap-3 rounded-md border border-neutral-200 bg-white p-3">
        <div className="h-20 w-20 shrink-0 animate-pulse rounded-md bg-neutral-100" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-200" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-neutral-200" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-neutral-200" />
        </div>
      </div>
      <div className="flex gap-3 rounded-md border border-neutral-200 bg-white p-3">
        <div className="h-20 w-20 shrink-0 animate-pulse rounded-md bg-neutral-100" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-4 w-2/3 animate-pulse rounded bg-neutral-200" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-neutral-200" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-neutral-200" />
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function ProductDetailLoadingSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 px-4 py-4"
      role="status"
      aria-live="polite"
    >
      <div className="aspect-square w-full animate-pulse rounded-md bg-neutral-200" />
      <div className="h-6 w-3/4 animate-pulse rounded bg-neutral-200" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-200" />
      <div className="h-24 w-full animate-pulse rounded-md bg-neutral-100" />
      <span className="sr-only">Loading product…</span>
    </div>
  );
}