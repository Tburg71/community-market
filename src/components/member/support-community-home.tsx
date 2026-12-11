"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";

import type { SupportModalPublicDto } from "@/lib/support/support-modal-service";

import { SupportCommunityModal } from "./support-community-modal";

type Props = {
  data: SupportModalPublicDto;
  initialOpen?: boolean;
};

export function SupportCommunityHome({ data, initialOpen = false }: Props) {
  const [open, setOpen] = useState(initialOpen);

  const funding = data.funding.enabled ? data.funding : null;

  return (
    <>
      <button
        type="button"
        className="w-full rounded-md border border-primary/20 bg-primary-tint p-4 text-left shadow-[var(--shadow-card)]"
        onClick={() => setOpen(true)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold text-neutral-900">
              Support the community
            </p>
            <p className="mt-1 text-sm text-neutral-700">
              Help cover the cost of running this platform.
            </p>
            {funding && funding.targetCents > 0 ? (
              <p className="mt-2 text-sm font-medium text-neutral-900">
                {funding.bannerProgressLabel}
              </p>
            ) : null}
          </div>
          <ChevronRight
            className="mt-1 h-5 w-5 shrink-0 text-neutral-500"
            aria-hidden
          />
        </div>
        {funding?.progressPercent !== null && funding?.progressPercent !== undefined ? (
          <div
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-neutral-200"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(funding.progressPercent)}
            aria-label={`Funding progress: ${funding.bannerProgressLabel}`}
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${funding.progressPercent}%` }}
            />
          </div>
        ) : null}
      </button>

      <SupportCommunityModal
        data={data}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}