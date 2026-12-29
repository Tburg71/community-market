import type { ProducerApplication } from "@prisma/client";

const MS_PER_DAY = 86_400_000;
const WINDOW_DAYS = 90;

export type TransparencyMetrics = {
  windowDays: number;
  applicationCount: number;
  approvalRatePercent: number | null;
  medianTimeToDecisionHours: number | null;
  approvedCount: number;
  deniedCount: number;
  pendingCount: number;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? null;
  }
  const lo = sorted[mid - 1];
  const hi = sorted[mid];
  if (lo === undefined || hi === undefined) return null;
  return (lo + hi) / 2;
}

export function computeTransparencyMetrics(
  rows: Pick<
    ProducerApplication,
    "status" | "createdAt" | "decidedAt"
  >[],
  now: Date = new Date(),
): TransparencyMetrics {
  const windowStart = new Date(now.getTime() - WINDOW_DAYS * MS_PER_DAY);

  const submittedInWindow = rows.filter((r) => r.createdAt >= windowStart);
  const decidedInWindow = rows.filter(
    (r) => r.decidedAt && r.decidedAt >= windowStart,
  );

  const approvedCount = decidedInWindow.filter(
    (r) => r.status === "approved",
  ).length;
  const deniedCount = decidedInWindow.filter(
    (r) => r.status === "denied",
  ).length;
  const decidedTotal = approvedCount + deniedCount;

  const approvalRatePercent =
    decidedTotal > 0 ? Math.round((approvedCount / decidedTotal) * 100) : null;

  const decisionDurationsMs = decidedInWindow
    .map((r) => {
      if (!r.decidedAt) return null;
      return r.decidedAt.getTime() - r.createdAt.getTime();
    })
    .filter((v): v is number => v !== null && v >= 0);

  const medianMs = median(decisionDurationsMs);
  const medianTimeToDecisionHours =
    medianMs === null ? null : Math.round(medianMs / (1000 * 60 * 60));

  const pendingCount = rows.filter((r) => r.status === "pending").length;

  return {
    windowDays: WINDOW_DAYS,
    applicationCount: submittedInWindow.length,
    approvalRatePercent,
    medianTimeToDecisionHours,
    approvedCount,
    deniedCount,
    pendingCount,
  };
}