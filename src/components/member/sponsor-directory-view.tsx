import Image from "next/image";
import Link from "next/link";

import { groupingLabel } from "@/lib/member/browse-client";
import type { SponsorDirectoryEntry } from "@/lib/member/sponsor-directory";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function SponsorProducerCard({ entry }: { entry: SponsorDirectoryEntry }) {
  return (
    <li>
      <Link
        href={`/producers/${entry.slug}`}
        className="flex min-h-[44px] gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-[var(--shadow-card)]"
      >
        {entry.logoUrl ? (
          <Image
            src={entry.logoUrl}
            alt=""
            width={56}
            height={56}
            className="h-14 w-14 shrink-0 rounded-full object-cover"
            unoptimized
          />
        ) : (
          <span
            aria-hidden
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-sm font-semibold text-neutral-700"
          >
            {initials(entry.displayName)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-neutral-900">
              {entry.displayName}
            </span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
              Sponsored
            </span>
          </div>
          {entry.tagline ? (
            <p className="mt-1 line-clamp-2 text-sm text-neutral-700">{entry.tagline}</p>
          ) : null}
          {entry.groupings.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {entry.groupings.map((grouping) => (
                <span
                  key={grouping}
                  className="inline-flex rounded-full bg-secondary/15 px-2 py-0.5 text-xs font-semibold text-secondary"
                >
                  {groupingLabel(grouping)}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </Link>
    </li>
  );
}

export function SponsorDirectoryView({ entries }: { entries: SponsorDirectoryEntry[] }) {
  if (entries.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-6 text-center">
        <p className="text-sm text-neutral-800">
          No producers are sponsoring the market right now.
        </p>
        <p className="mt-3 text-sm text-neutral-700">
          Producers can support the community at{" "}
          <strong className="font-semibold text-neutral-900">$10/month</strong> (offline
          payment) for a spot on this page and other sponsor benefits. Include a payment
          reference when you use{" "}
          <Link href="/?support=open" className="font-semibold text-primary">
            Support the community
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-700">
        These vendors currently support the market. Listings are labeled{" "}
        <strong className="font-semibold text-neutral-900">Sponsored</strong> — separate
        from trust badges and organic browse ranking.
      </p>
      <ul className="space-y-3">
        {entries.map((entry) => (
          <SponsorProducerCard key={entry.slug} entry={entry} />
        ))}
      </ul>
    </div>
  );
}