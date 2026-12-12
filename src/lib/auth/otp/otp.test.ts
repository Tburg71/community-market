import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: { findUnique: vi.fn() },
    smsMessage: { count: vi.fn() },
  },
}));

vi.mock("@/lib/sms/deliver", () => ({
  deliverOutboundSms: vi.fn().mockResolvedValue({ outcome: "sent", messageId: "sms_1" }),
}));

import { prisma } from "@/lib/db";

import {
  issueOtpChallenge,
  verifyOtpChallenge,
} from "@/lib/auth/otp/challenge";
import {
  OTP_VERIFY_ATTEMPT_LIMIT_MESSAGE,
} from "@/lib/auth/otp/constants";
import {
  isOtpSendRateLimited,
  otpSendWindowStart,
} from "@/lib/auth/otp/rate-limits";
import { sendPhoneOtp, verifyPhoneOtp } from "@/lib/auth/otp/service";

describe("OTP rate limits (UC-SC-106, UC-SC-107)", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-auth-secret";
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue({
      otpMaxPerHourPerPhone: 5,
      otpMaxAttemptsPerCode: 10,
    } as never);
  });

  it("rejects the 6th OTP send in one hour (UC-SC-106)", async () => {
    const now = new Date("2026-06-15T12:00:00.000Z");
    vi.mocked(prisma.smsMessage.count).mockResolvedValue(5);

    const result = await sendPhoneOtp({ phoneE164: "+15551234567", now });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(429);
      expect(result.message).toContain("Too many verification requests");
    }
  });

  it("verifyPhoneOtp returns 429 after attempt limit (UC-SC-107)", async () => {
    const now = new Date("2026-06-15T12:00:00.000Z");
    let token = issueOtpChallenge({
      phoneE164: "+15551234567",
      code: "123456",
      now,
      attempts: 0,
    });

    for (let i = 0; i < 9; i += 1) {
      const attempt = await verifyPhoneOtp({
        phoneE164: "+15551234567",
        code: "000000",
        challengeToken: token,
        now,
      });
      expect(attempt.ok).toBe(false);
      if (!attempt.ok && attempt.challengeToken) {
        token = attempt.challengeToken;
      }
    }

    const finalAttempt = await verifyPhoneOtp({
      phoneE164: "+15551234567",
      code: "000000",
      challengeToken: token,
      now,
    });
    expect(finalAttempt.ok).toBe(false);
    if (!finalAttempt.ok) {
      expect(finalAttempt.status).toBe(429);
      expect(finalAttempt.message).toBe(OTP_VERIFY_ATTEMPT_LIMIT_MESSAGE);
    }
  });

  it("locks out after 10 failed verification attempts (UC-SC-107)", () => {
    const now = new Date("2026-06-15T12:00:00.000Z");
    let token = issueOtpChallenge({
      phoneE164: "+15551234567",
      code: "123456",
      now,
      attempts: 0,
    });

    for (let i = 0; i < 9; i += 1) {
      const attempt = verifyOtpChallenge({
        challengeToken: token,
        phoneE164: "+15551234567",
        code: "000000",
        maxAttempts: 10,
        now,
      });
      expect(attempt.ok).toBe(false);
      if (!attempt.ok && attempt.nextChallengeToken) {
        token = attempt.nextChallengeToken;
      }
    }

    const finalAttempt = verifyOtpChallenge({
      challengeToken: token,
      phoneE164: "+15551234567",
      code: "000000",
      maxAttempts: 10,
      now,
    });
    expect(finalAttempt.ok).toBe(false);
    if (!finalAttempt.ok) {
      expect(finalAttempt.reason).toBe("attempt_limit");
    }
  });

  it("verifyPhoneOtp returns uniform invalid message for wrong codes", async () => {
    const now = new Date("2026-06-15T12:00:00.000Z");
    const token = issueOtpChallenge({
      phoneE164: "+15551234567",
      code: "123456",
      now,
    });

    const result = await verifyPhoneOtp({
      phoneE164: "+15551234567",
      code: "654321",
      challengeToken: token,
      now,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(401);
      expect(result.message).toBe("Invalid or expired verification code.");
    }
  });

  it("computes hourly send window start", () => {
    const now = new Date("2026-06-15T12:30:00.000Z");
    expect(otpSendWindowStart(now).toISOString()).toBe(
      new Date("2026-06-15T11:30:00.000Z").toISOString(),
    );
    expect(isOtpSendRateLimited(4, 5)).toBe(false);
    expect(isOtpSendRateLimited(5, 5)).toBe(true);
  });
});