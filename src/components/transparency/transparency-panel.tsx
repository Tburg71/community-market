import type { TransparencyMetrics } from "@/lib/producer-application/transparency";

function MetricCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold text-neutral-900">{value}</p>
    </div>
  );
}

export function TransparencyPanel({
  metrics,
  className = "",
}: {
  metrics: TransparencyMetrics;
  className?: string;
}) {
  const approvalRate =
    metrics.approvalRatePercent === null
      ? "—"
      : `${metrics.approvalRatePercent}%`;
  const medianTime =
    metrics.medianTimeToDecisionHours === null
      ? "—"
      : `${metrics.medianTimeToDecisionHours}h`;

  return (
    <article className={className}>
      <h1 className="text-2xl font-bold text-neutral-900">
        Community transparency
      </h1>
      <p className="mt-2 text-sm text-neutral-700">
        Last {metrics.windowDays} days
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <MetricCard
          label="Applications"
          value={String(metrics.applicationCount)}
        />
        <MetricCard label="Approval rate" value={approvalRate} />
        <MetricCard label="Median time to decision" value={medianTime} />
      </div>

      <ul className="mt-6 space-y-2 text-sm text-neutral-800">
        <li>Approved: {metrics.approvedCount}</li>
        <li>Denied: {metrics.deniedCount}</li>
        <li>Pending: {metrics.pendingCount}</li>
      </ul>

      <p className="mt-6 text-sm text-neutral-600">
        This view is public. Individual applicants are not listed.
      </p>
    </article>
  );
}