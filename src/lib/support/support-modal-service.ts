import { prisma } from "@/lib/db";
import { paymentQrDisclaimer, paymentQrPlatformLabel } from "@/lib/order/order-member-display";

import {
  DEFAULT_SUPPORT_MODAL_BODY,
  SUPPORT_CONTRIBUTION_DISCLAIMER,
  formatSupportFundingBannerProgress,
  formatSupportFundingGoalLine,
  formatSupportFundingModalSummary,
  formatSupportFundingRaisedLine,
  supportFundingProgressPercent,
} from "./funding-display";

export type SupportPaymentQrDto = {
  id: string;
  platformLabel: string;
  handle: string | null;
  qrImageUrl: string;
};

export type SupportFundingDto =
  | { enabled: false }
  | {
      enabled: true;
      targetCents: number;
      raisedCents: number;
      periodLabel: string;
      goalLine: string;
      raisedLine: string;
      modalSummaryLine: string;
      bannerProgressLabel: string;
      progressPercent: number | null;
    };

export type SupportModalPublicDto = {
  bodyText: string;
  funding: SupportFundingDto;
  founderDisplayName: string;
  paymentQrs: SupportPaymentQrDto[];
  qrDisclaimer: string | null;
  contributionDisclaimer: string;
};

const SUPPORT_CONFIG_SELECT = {
  supportModalEnabled: true,
  supportModalText: true,
  supportFundingEnabled: true,
  supportFundingTargetCents: true,
  supportFundingRaisedCents: true,
  supportFundingPeriodLabel: true,
} as const;

export async function loadSupportModalPublicData(): Promise<SupportModalPublicDto | null> {
  const config = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: SUPPORT_CONFIG_SELECT,
  });
  if (!config?.supportModalEnabled) {
    return null;
  }

  const founder = await prisma.person.findFirst({
    where: { roles: { some: { role: "founder" } } },
    select: {
      displayName: true,
      paymentQrs: {
        where: { status: "active" },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          platform: true,
          handle: true,
          qrImageUrl: true,
        },
      },
    },
  });

  const founderDisplayName = founder?.displayName?.trim() || "the founder";
  const paymentQrs =
    founder?.paymentQrs.map((qr) => ({
      id: qr.id,
      platformLabel: paymentQrPlatformLabel(qr.platform),
      handle: qr.handle,
      qrImageUrl: qr.qrImageUrl,
    })) ?? [];

  const bodyText = config.supportModalText.trim() || DEFAULT_SUPPORT_MODAL_BODY;

  let funding: SupportFundingDto = { enabled: false };
  if (config.supportFundingEnabled) {
    const targetCents = config.supportFundingTargetCents;
    const raisedCents = config.supportFundingRaisedCents;
    const periodLabel = config.supportFundingPeriodLabel;
    funding = {
      enabled: true,
      targetCents,
      raisedCents,
      periodLabel,
      goalLine: formatSupportFundingGoalLine(targetCents, periodLabel),
      raisedLine: formatSupportFundingRaisedLine(raisedCents),
      modalSummaryLine: formatSupportFundingModalSummary(
        raisedCents,
        targetCents,
        periodLabel,
      ),
      bannerProgressLabel: formatSupportFundingBannerProgress(
        raisedCents,
        targetCents,
      ),
      progressPercent: supportFundingProgressPercent(raisedCents, targetCents),
    };
  }

  return {
    bodyText,
    funding,
    founderDisplayName,
    paymentQrs,
    qrDisclaimer:
      paymentQrs.length > 0 ? paymentQrDisclaimer(founderDisplayName) : null,
    contributionDisclaimer: SUPPORT_CONTRIBUTION_DISCLAIMER,
  };
}