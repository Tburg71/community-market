import { z } from "zod";

import { prisma } from "@/lib/db";
import { validateAdminReason } from "@/lib/admin/user-management/validate";

import {
  FOUNDER_SYSTEM_CONFIG_SELECT,
  type FounderSystemConfig,
} from "./founder-fields";

export type ServiceError = {
  ok: false;
  status: number;
  error: string;
  fieldErrors?: Record<string, string[]>;
};
export type ServiceOk<T> = { ok: true; data: T };

const positiveInt = z.number().int().min(1);
const nonNegativeInt = z.number().int().min(0);

export const founderSystemConfigSchema = z
  .object({
    homeBannerText: z.string().max(500),
    supportModalEnabled: z.boolean(),
    supportModalText: z.string().max(4000),
    supportFundingEnabled: z.boolean(),
    supportFundingTargetCents: nonNegativeInt,
    supportFundingRaisedCents: nonNegativeInt,
    supportFundingPeriodLabel: z.string().max(120),
    inviteCodeRequired: z.boolean(),
    inviteCode: z.string().max(64).nullable(),
    feedbackVoteDailyLimit: positiveInt,
    keywordRateLimitPerDay: positiveInt,
    keywordDigestThreshold: positiveInt,
    mediaFreeMaxImages: positiveInt,
    mediaFreeMaxVideos: nonNegativeInt,
    mediaFreeMaxVideoSeconds: positiveInt,
    mediaPaidMaxImages: positiveInt,
    mediaPaidMaxVideos: nonNegativeInt,
    mediaPaidMaxVideoSeconds: positiveInt,
    auctionConfirmWindowHoursDefault: positiveInt,
    auctionMinConfirmWindowHours: positiveInt,
    auctionBidMinimumCents: positiveInt,
    cartHoldMinutes: positiveInt,
    orderAutoConfirmDays: positiveInt,
    maxQrsPerPerson: positiveInt,
    bidCollusionThresholdWins: positiveInt,
    bidCollusionThresholdCancellations: positiveInt,
    queueCancelFlagThreshold: positiveInt,
    queueCancelFlagWindowDays: positiveInt,
    otpMaxPerHourPerPhone: positiveInt,
    otpMaxAttemptsPerCode: positiveInt,
    trustRatingWindowDays: positiveInt,
    trustBadgeEstablishedMinWeighted: nonNegativeInt,
    trustBadgeTrustedMinWeighted: nonNegativeInt,
    trustBadgeEstablishedMinAverage: positiveInt,
    trustBadgeTrustedMinAverage: positiveInt,
    trustBadgeNewMaxWeighted: nonNegativeInt,
    producerFreeMaxActiveProducts: positiveInt,
    producerPaidMaxActiveProducts: positiveInt,
    producerFreeMaxBatchesPerProduct: positiveInt,
    producerPaidMaxBatchesPerProduct: positiveInt,
    reason: z.string().superRefine((value, ctx) => {
      const message = validateAdminReason(value);
      if (message) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    }),
  })
  .superRefine((data, ctx) => {
    if (data.inviteCodeRequired && !data.inviteCode?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invite code is required when invite gate is enabled",
        path: ["inviteCode"],
      });
    }
    if (
      data.auctionMinConfirmWindowHours >
      data.auctionConfirmWindowHoursDefault
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Minimum confirm window cannot exceed the default",
        path: ["auctionMinConfirmWindowHours"],
      });
    }
  });

export type FounderSystemConfigInput = z.infer<typeof founderSystemConfigSchema>;

export async function loadFounderSystemConfig(): Promise<FounderSystemConfig> {
  const row = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: FOUNDER_SYSTEM_CONFIG_SELECT,
  });
  if (!row) {
    throw new Error("SystemConfig row missing");
  }
  return row;
}

function formatConfigAuditValue(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

/** Builds the field-change portion of a founder SystemConfig audit reason. */
export function summarizeConfigChanges(
  before: FounderSystemConfig,
  after: Omit<FounderSystemConfigInput, "reason">,
): string {
  const keys = Object.keys(FOUNDER_SYSTEM_CONFIG_SELECT) as (keyof FounderSystemConfig)[];
  const parts: string[] = [];
  for (const key of keys) {
    const prev = before[key];
    const next = after[key];
    if (prev !== next) {
      parts.push(
        `${String(key)}: ${formatConfigAuditValue(prev)} → ${formatConfigAuditValue(next)}`,
      );
    }
  }
  if (parts.length === 0) return "No field changes";
  return parts.join("; ");
}

export function buildFounderSystemConfigAuditReason(input: {
  before: FounderSystemConfig;
  after: Omit<FounderSystemConfigInput, "reason">;
  adminReason: string;
}): string {
  const changes = summarizeConfigChanges(input.before, input.after);
  return `${changes}. Reason: ${input.adminReason.trim()}`;
}

export async function updateFounderSystemConfig(input: {
  founderId: string;
  patch: FounderSystemConfigInput;
}): Promise<ServiceOk<FounderSystemConfig> | ServiceError> {
  const parsed = founderSystemConfigSchema.safeParse(input.patch);
  if (!parsed.success) {
    const { fieldErrors } = parsed.error.flatten();
    return {
      ok: false,
      status: 422,
      error: "Validation failed",
      fieldErrors,
    };
  }

  const before = await loadFounderSystemConfig();
  const { reason, inviteCode, ...data } = parsed.data;

  const inviteCodeValue =
    data.inviteCodeRequired ? inviteCode?.trim() || null : inviteCode?.trim() || null;

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.systemConfig.update({
      where: { id: 1 },
      data: {
        ...data,
        inviteCode: inviteCodeValue,
      },
      select: FOUNDER_SYSTEM_CONFIG_SELECT,
    });
    await tx.adminAction.create({
      data: {
        adminId: input.founderId,
        action: "system_config_change",
        targetEntityType: "system_config",
        targetEntityId: "1",
        reason: buildFounderSystemConfigAuditReason({
          before,
          after: { ...data, inviteCode: inviteCodeValue },
          adminReason: reason,
        }),
      },
    });
    return row;
  });

  return { ok: true, data: updated };
}