import {
  OTP_SEND_OK_MESSAGE,
  OTP_SEND_RATE_LIMIT_MESSAGE,
  OTP_VERIFY_ATTEMPT_LIMIT_MESSAGE,
  OTP_VERIFY_INVALID_MESSAGE,
  OTP_SMS_TEMPLATE_KEY,
} from "@/lib/auth/otp/constants";
import {
  generateOtpCode,
  issueOtpChallenge,
  verifyOtpChallenge,
} from "@/lib/auth/otp/challenge";
import {
  countOtpSendsInLastHour,
  isOtpSendRateLimited,
} from "@/lib/auth/otp/rate-limits";
import { prisma } from "@/lib/db";
import { deliverOutboundSms } from "@/lib/sms/deliver";

export type SendOtpResult =
  | {
      ok: true;
      message: string;
      challengeToken: string;
    }
  | {
      ok: false;
      status: 429;
      message: string;
    };

export async function sendPhoneOtp(input: {
  phoneE164: string;
  now?: Date;
}): Promise<SendOtpResult> {
  const now = input.now ?? new Date();
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  const maxPerHour = config?.otpMaxPerHourPerPhone ?? 5;

  const recentSends = await countOtpSendsInLastHour(input.phoneE164, now);
  if (isOtpSendRateLimited(recentSends, maxPerHour)) {
    return {
      ok: false,
      status: 429,
      message: OTP_SEND_RATE_LIMIT_MESSAGE,
    };
  }

  const code = generateOtpCode();
  const challengeToken = issueOtpChallenge({
    phoneE164: input.phoneE164,
    code,
    now,
  });

  const body = `Your verification code is ${code}. It expires in 15 minutes.`;
  await deliverOutboundSms({
    to: input.phoneE164,
    body,
    category: "transactional",
    templateKey: OTP_SMS_TEMPLATE_KEY,
    bypassQuietHours: true,
    now,
  });

  return {
    ok: true,
    message: OTP_SEND_OK_MESSAGE,
    challengeToken,
  };
}

export type VerifyOtpResult =
  | { ok: true }
  | {
      ok: false;
      status: 401 | 429;
      message: string;
      challengeToken?: string;
    };

export async function verifyPhoneOtp(input: {
  phoneE164: string;
  code: string;
  challengeToken: string;
  now?: Date;
}): Promise<VerifyOtpResult> {
  const now = input.now ?? new Date();
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  const maxAttempts = config?.otpMaxAttemptsPerCode ?? 10;

  const attempt = verifyOtpChallenge({
    challengeToken: input.challengeToken,
    phoneE164: input.phoneE164,
    code: input.code,
    maxAttempts,
    now,
  });

  if (attempt.ok) {
    return { ok: true };
  }

  if (attempt.reason === "attempt_limit") {
    return {
      ok: false,
      status: 429,
      message: OTP_VERIFY_ATTEMPT_LIMIT_MESSAGE,
    };
  }

  return {
    ok: false,
    status: 401,
    message: OTP_VERIFY_INVALID_MESSAGE,
    challengeToken: attempt.nextChallengeToken,
  };
}