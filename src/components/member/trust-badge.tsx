import type { TrustBadgeTier } from "@prisma/client";

const LABELS: Record<TrustBadgeTier, string> = {
  new: "New",
  established: "Established",
  trusted: "Trusted",
};

export function TrustBadge({
  tier,
  className = "",
}: {
  tier: TrustBadgeTier | string;
  className?: string;
}) {
  const label =
    tier in LABELS
      ? LABELS[tier as TrustBadgeTier]
      : LABELS.new;
  return (
    <span
      className={`inline-flex items-center rounded-full bg-primary-tint px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary ${className}`}
    >
      {label}
    </span>
  );
}