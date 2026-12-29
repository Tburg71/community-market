import { formatPrice } from "@/lib/member/product-detail-service";

export const SUPPORT_CONTRIBUTION_DISCLAIMER =
  "Contributions are voluntary and do not purchase any goods or services. They cover the cost of running the platform.";

export const SUPPORT_NO_FOUNDER_QRS_MESSAGE =
  "Contact the founder for ways to contribute.";

export const DEFAULT_SUPPORT_MODAL_BODY =
  "This platform is a community service. If you find it useful, you can chip in to help cover hosting and SMS costs.";

/** Progress ratio 0–100 for aria; null when no target bar should show. */
export function supportFundingProgressPercent(
  raisedCents: number,
  targetCents: number,
): number | null {
  if (targetCents <= 0) return null;
  const ratio = (raisedCents / targetCents) * 100;
  return Math.min(100, Math.max(0, ratio));
}

export function formatSupportFundingGoalLine(
  targetCents: number,
  periodLabel: string,
): string {
  const amount = formatPrice(targetCents) ?? "$0.00";
  const period = periodLabel.trim();
  return period
    ? `Goal: ${amount} for ${period}.`
    : `Goal: ${amount}.`;
}

export function formatSupportFundingRaisedLine(raisedCents: number): string {
  const amount = formatPrice(raisedCents) ?? "$0.00";
  return `Raised so far: ${amount}.`;
}

/** Home banner / compact progress copy, e.g. "$340 of $600". */
export function formatSupportFundingBannerProgress(
  raisedCents: number,
  targetCents: number,
): string {
  const raised = formatPrice(raisedCents) ?? "$0.00";
  const target = formatPrice(targetCents) ?? "$0.00";
  return `${raised} of ${target}`;
}

/** Modal summary line matching UI mock, e.g. "$340 of $600 for the next 6 months". */
export function formatSupportFundingModalSummary(
  raisedCents: number,
  targetCents: number,
  periodLabel: string,
): string {
  const progress = formatSupportFundingBannerProgress(raisedCents, targetCents);
  const period = periodLabel.trim();
  return period ? `${progress} for ${period}` : progress;
}