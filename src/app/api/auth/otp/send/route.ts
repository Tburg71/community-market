import { NextResponse } from "next/server";
import { z } from "zod";

import {
  checkOtpSendByIp,
} from "@/lib/auth/credential-rate-limits";
import { OTP_SEND_RATE_LIMIT_MESSAGE } from "@/lib/auth/otp/constants";
import { sendPhoneOtp } from "@/lib/auth/otp/service";
import { getClientIpFromRequest } from "@/lib/auth/request-client-ip";
import { toE164UsPhone } from "@/lib/phone";

const bodySchema = z.object({
  phone: z.string().trim().min(1),
});

export async function POST(request: Request) {
  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const phoneE164 = toE164UsPhone(parsed.data.phone);
  if (!phoneE164) {
    return NextResponse.json(
      { error: "Enter a valid US phone number" },
      { status: 400 },
    );
  }

  if (!checkOtpSendByIp(getClientIpFromRequest(request))) {
    return NextResponse.json(
      { error: OTP_SEND_RATE_LIMIT_MESSAGE },
      { status: 429 },
    );
  }

  const result = await sendPhoneOtp({ phoneE164 });
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    message: result.message,
    challengeToken: result.challengeToken,
  });
}