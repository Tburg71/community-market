import Image from "next/image";
import Link from "next/link";

import { TrustBadge } from "@/components/member/trust-badge";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function ProducerLine({
  displayName,
  trustBadgeTier,
  logoUrl,
  profileSlug,
}: {
  displayName: string;
  trustBadgeTier: string;
  logoUrl: string | null;
  profileSlug?: string | null;
}) {
  const nameNode = profileSlug ? (
    <Link
      href={`/producers/${profileSlug}`}
      className="min-w-0 truncate text-sm font-semibold text-primary"
    >
      {displayName}
    </Link>
  ) : (
    <span className="min-w-0 truncate text-sm text-neutral-700">
      {displayName}
    </span>
  );

  return (
    <div className="flex items-center gap-2">
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 shrink-0 rounded-full object-cover"
          unoptimized
        />
      ) : (
        <span
          aria-hidden
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-[11px] font-semibold text-neutral-700"
        >
          {initials(displayName)}
        </span>
      )}
      {nameNode}
      <TrustBadge tier={trustBadgeTier} />
    </div>
  );
}