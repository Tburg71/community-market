"use client";

import { Info } from "lucide-react";
import { useId, useState } from "react";

import type { TrustBadgeTier } from "@prisma/client";

const LABELS: Record<TrustBadgeTier, string> = {
  new: "New",
  established: "Established",
  trusted: "Trusted",
};

const TIER_CLASS: Record<TrustBadgeTier, string> = {
  new: "border border-neutral-500 bg-transparent text-neutral-600",
  established: "bg-primary-tint text-primary",
  trusted: "bg-primary text-white",
};

const TOOLTIP =
  "Based on completed transactions on this platform. Individual feedback is private.";

export function TrustBadge({
  tier,
  className = "",
  showTooltip = false,
}: {
  tier: TrustBadgeTier | string;
  className?: string;
  showTooltip?: boolean;
}) {
  const resolved: TrustBadgeTier =
    tier in LABELS ? (tier as TrustBadgeTier) : "new";
  const label = LABELS[resolved];
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span
        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${TIER_CLASS[resolved]}`}
      >
        {label}
      </span>
      {showTooltip ? (
        <span className="relative">
          <button
            type="button"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-neutral-500"
            aria-label="About trust badges"
            aria-describedby={open ? tooltipId : undefined}
            onClick={() => setOpen((v) => !v)}
          >
            <Info className="h-4 w-4" aria-hidden />
          </button>
          {open ? (
            <span
              id={tooltipId}
              role="tooltip"
              className="absolute left-1/2 top-full z-20 mt-1 w-48 -translate-x-1/2 rounded-md border border-neutral-200 bg-white p-2 text-left text-[11px] font-normal normal-case tracking-normal text-neutral-700 shadow-md"
            >
              {TOOLTIP}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}