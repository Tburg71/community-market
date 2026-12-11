import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyPhoneOtp } from "@/lib/auth/otp/service";
import { toE164UsPhone } from "@/lib/phone";

const bodySchema = z.object({
  phone: z.string().trim().min(1),
  code: z.string().trim().min(1),
  challengeToken: z.string().trim().min(1),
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

  const result = await verifyPhoneOtp({
    phoneE164,
    code: parsed.data.code,
    challengeToken: parsed.data.challengeToken,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.message,
        ...(result.challengeToken
          ? { challengeToken: result.challengeToken }
          : {}),
      },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true, verified: true });
}