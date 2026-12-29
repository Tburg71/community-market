import { prisma } from "@/lib/db";

import { OTP_SMS_TEMPLATE_KEY } from "@/lib/auth/otp/constants";

const MS_PER_HOUR = 3_600_000;

export function otpSendWindowStart(now: Date): Date {
  return new Date(now.getTime() - MS_PER_HOUR);
}

export async function countOtpSendsInLastHour(
  phoneE164: string,
  now: Date,
): Promise<number> {
  return prisma.smsMessage.count({
    where: {
      phoneE164,
      direction: "outbound",
      templateKey: OTP_SMS_TEMPLATE_KEY,
      createdAt: { gte: otpSendWindowStart(now) },
      status: { in: ["sent", "delivered", "deferred"] },
    },
  });
}

export function isOtpSendRateLimited(
  sendCountLastHour: number,
  maxPerHour: number,
): boolean {
  return sendCountLastHour >= maxPerHour;
}