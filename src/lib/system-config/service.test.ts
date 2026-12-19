import { describe, expect, it } from "vitest";

import {
  buildFounderSystemConfigAuditReason,
  founderSystemConfigSchema,
  summarizeConfigChanges,
} from "./service";
import type { FounderSystemConfig } from "./founder-fields";

describe("founderSystemConfigSchema", () => {
  const base = {
    homeBannerText: "",
    supportModalEnabled: true,
    supportModalText: "",
    supportFundingEnabled: false,
    supportFundingTargetCents: 0,
    supportFundingRaisedCents: 0,
    supportFundingPeriodLabel: "",
    inviteCodeRequired: false,
    inviteCode: null,
    feedbackVoteDailyLimit: 20,
    keywordRateLimitPerDay: 5,
    keywordDigestThreshold: 5,
    mediaFreeMaxImages: 6,
    mediaFreeMaxVideos: 1,
    mediaFreeMaxVideoSeconds: 60,
    mediaPaidMaxImages: 12,
    mediaPaidMaxVideos: 3,
    mediaPaidMaxVideoSeconds: 180,
    auctionConfirmWindowHoursDefault: 24,
    auctionMinConfirmWindowHours: 1,
    auctionBidMinimumCents: 100,
    cartHoldMinutes: 30,
    orderAutoConfirmDays: 7,
    maxQrsPerPerson: 10,
    bidCollusionThresholdWins: 3,
    bidCollusionThresholdCancellations: 2,
    queueCancelFlagThreshold: 3,
    queueCancelFlagWindowDays: 30,
    otpMaxPerHourPerPhone: 5,
    otpMaxAttemptsPerCode: 10,
    trustRatingWindowDays: 14,
    trustBadgeEstablishedMinWeighted: 3,
    trustBadgeTrustedMinWeighted: 10,
    trustBadgeEstablishedMinAverage: 40,
    trustBadgeTrustedMinAverage: 45,
    trustBadgeNewMaxWeighted: 2,
    producerFreeMaxActiveProducts: 10,
    producerPaidMaxActiveProducts: 50,
    producerFreeMaxBatchesPerProduct: 5,
    producerPaidMaxBatchesPerProduct: 10,
    reason: "Tune limits for launch",
  };

  it("accepts valid config", () => {
    expect(founderSystemConfigSchema.safeParse(base).success).toBe(true);
  });

  it("requires invite code when gate enabled", () => {
    const result = founderSystemConfigSchema.safeParse({
      ...base,
      inviteCodeRequired: true,
      inviteCode: null,
    });
    expect(result.success).toBe(false);
  });

  it("rejects min confirm window above default", () => {
    const result = founderSystemConfigSchema.safeParse({
      ...base,
      auctionConfirmWindowHoursDefault: 2,
      auctionMinConfirmWindowHours: 4,
    });
    expect(result.success).toBe(false);
  });

  it("returns validateAdminReason message for empty reason", () => {
    const result = founderSystemConfigSchema.safeParse({
      ...base,
      reason: "",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.flatten().fieldErrors.reason).toEqual([
      "Reason must be at least 3 characters",
    ]);
  });
});

describe("summarizeConfigChanges", () => {
  const snapshot: FounderSystemConfig = {
    homeBannerText: "",
    supportModalEnabled: true,
    supportModalText: "",
    supportFundingEnabled: false,
    supportFundingTargetCents: 0,
    supportFundingRaisedCents: 0,
    supportFundingPeriodLabel: "",
    inviteCodeRequired: false,
    inviteCode: null,
    feedbackVoteDailyLimit: 20,
    keywordRateLimitPerDay: 5,
    keywordDigestThreshold: 5,
    mediaFreeMaxImages: 6,
    mediaFreeMaxVideos: 1,
    mediaFreeMaxVideoSeconds: 60,
    mediaPaidMaxImages: 12,
    mediaPaidMaxVideos: 3,
    mediaPaidMaxVideoSeconds: 180,
    auctionConfirmWindowHoursDefault: 24,
    auctionMinConfirmWindowHours: 1,
    auctionBidMinimumCents: 100,
    cartHoldMinutes: 30,
    orderAutoConfirmDays: 7,
    maxQrsPerPerson: 10,
    bidCollusionThresholdWins: 3,
    bidCollusionThresholdCancellations: 2,
    queueCancelFlagThreshold: 3,
    queueCancelFlagWindowDays: 30,
    otpMaxPerHourPerPhone: 5,
    otpMaxAttemptsPerCode: 10,
    trustRatingWindowDays: 14,
    trustBadgeEstablishedMinWeighted: 3,
    trustBadgeTrustedMinWeighted: 10,
    trustBadgeEstablishedMinAverage: 40,
    trustBadgeTrustedMinAverage: 45,
    trustBadgeNewMaxWeighted: 2,
    producerFreeMaxActiveProducts: 10,
    producerPaidMaxActiveProducts: 50,
    producerFreeMaxBatchesPerProduct: 5,
    producerPaidMaxBatchesPerProduct: 10,
  };

  it("formats each changed field as old → new", () => {
    const after = {
      ...snapshot,
      producerPaidMaxBatchesPerProduct: 12,
      mediaFreeMaxImages: 8,
    };
    expect(summarizeConfigChanges(snapshot, after)).toBe(
      "mediaFreeMaxImages: 6 → 8; producerPaidMaxBatchesPerProduct: 10 → 12",
    );
  });

  it("keeps admin reason separate from field values", () => {
    const after = {
      ...snapshot,
      producerPaidMaxBatchesPerProduct: 12,
    };
    expect(
      buildFounderSystemConfigAuditReason({
        before: snapshot,
        after,
        adminReason: "testing",
      }),
    ).toBe(
      "producerPaidMaxBatchesPerProduct: 10 → 12. Reason: testing",
    );
  });
});