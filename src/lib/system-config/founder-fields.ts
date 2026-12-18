import type { SystemConfig } from "@prisma/client";

/** Founder-editable subset of `SystemConfig` (§17). */
export type FounderSystemConfig = Pick<
  SystemConfig,
  | "homeBannerText"
  | "supportModalEnabled"
  | "supportModalText"
  | "supportFundingEnabled"
  | "supportFundingTargetCents"
  | "supportFundingRaisedCents"
  | "supportFundingPeriodLabel"
  | "inviteCodeRequired"
  | "inviteCode"
  | "feedbackVoteDailyLimit"
  | "keywordRateLimitPerDay"
  | "keywordDigestThreshold"
  | "mediaFreeMaxImages"
  | "mediaFreeMaxVideos"
  | "mediaFreeMaxVideoSeconds"
  | "mediaPaidMaxImages"
  | "mediaPaidMaxVideos"
  | "mediaPaidMaxVideoSeconds"
  | "auctionConfirmWindowHoursDefault"
  | "auctionMinConfirmWindowHours"
  | "auctionBidMinimumCents"
  | "cartHoldMinutes"
  | "orderAutoConfirmDays"
  | "maxQrsPerPerson"
  | "bidCollusionThresholdWins"
  | "bidCollusionThresholdCancellations"
  | "queueCancelFlagThreshold"
  | "queueCancelFlagWindowDays"
  | "otpMaxPerHourPerPhone"
  | "otpMaxAttemptsPerCode"
  | "trustRatingWindowDays"
  | "trustBadgeEstablishedMinWeighted"
  | "trustBadgeTrustedMinWeighted"
  | "trustBadgeEstablishedMinAverage"
  | "trustBadgeTrustedMinAverage"
  | "trustBadgeNewMaxWeighted"
  | "producerFreeMaxActiveProducts"
  | "producerPaidMaxActiveProducts"
  | "producerFreeMaxBatchesPerProduct"
  | "producerPaidMaxBatchesPerProduct"
>;

export const FOUNDER_SYSTEM_CONFIG_SELECT = {
  homeBannerText: true,
  supportModalEnabled: true,
  supportModalText: true,
  supportFundingEnabled: true,
  supportFundingTargetCents: true,
  supportFundingRaisedCents: true,
  supportFundingPeriodLabel: true,
  inviteCodeRequired: true,
  inviteCode: true,
  feedbackVoteDailyLimit: true,
  keywordRateLimitPerDay: true,
  keywordDigestThreshold: true,
  mediaFreeMaxImages: true,
  mediaFreeMaxVideos: true,
  mediaFreeMaxVideoSeconds: true,
  mediaPaidMaxImages: true,
  mediaPaidMaxVideos: true,
  mediaPaidMaxVideoSeconds: true,
  auctionConfirmWindowHoursDefault: true,
  auctionMinConfirmWindowHours: true,
  auctionBidMinimumCents: true,
  cartHoldMinutes: true,
  orderAutoConfirmDays: true,
  maxQrsPerPerson: true,
  bidCollusionThresholdWins: true,
  bidCollusionThresholdCancellations: true,
  queueCancelFlagThreshold: true,
  queueCancelFlagWindowDays: true,
  otpMaxPerHourPerPhone: true,
  otpMaxAttemptsPerCode: true,
  trustRatingWindowDays: true,
  trustBadgeEstablishedMinWeighted: true,
  trustBadgeTrustedMinWeighted: true,
  trustBadgeEstablishedMinAverage: true,
  trustBadgeTrustedMinAverage: true,
  trustBadgeNewMaxWeighted: true,
  producerFreeMaxActiveProducts: true,
  producerPaidMaxActiveProducts: true,
  producerFreeMaxBatchesPerProduct: true,
  producerPaidMaxBatchesPerProduct: true,
} as const satisfies Record<keyof FounderSystemConfig, true>;