import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

import {
  OTP_CHALLENGE_TTL_MS,
} from "@/lib/auth/otp/constants";

type OtpChallengePayload = {
  ph: string;
  h: string;
  a: number;
  exp: number;
};

function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured");
  }
  return secret;
}

function hashOtpCode(code: string): string {
  return createHmac("sha256", authSecret())
    .update(`otp:${code}`)
    .digest("hex");
}

function signPayload(payload: OtpChallengePayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", authSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

function parseChallengeToken(
  token: string,
): OtpChallengePayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", authSecret())
    .update(body)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as OtpChallengePayload;
    if (
      typeof parsed.ph !== "string" ||
      typeof parsed.h !== "string" ||
      typeof parsed.a !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateOtpCode(): string {
  const num = randomInt(0, 1_000_000);
  return num.toString().padStart(6, "0");
}

export function issueOtpChallenge(input: {
  phoneE164: string;
  code: string;
  now?: Date;
  attempts?: number;
}): string {
  const now = input.now ?? new Date();
  const payload: OtpChallengePayload = {
    ph: input.phoneE164,
    h: hashOtpCode(input.code),
    a: input.attempts ?? 0,
    exp: now.getTime() + OTP_CHALLENGE_TTL_MS,
  };
  return signPayload(payload);
}

export type OtpVerifyAttemptResult =
  | { ok: true }
  | {
      ok: false;
      reason: "invalid" | "expired" | "attempt_limit";
      nextChallengeToken?: string;
    };

export function verifyOtpChallenge(input: {
  challengeToken: string;
  phoneE164: string;
  code: string;
  maxAttempts: number;
  now?: Date;
}): OtpVerifyAttemptResult {
  const now = input.now ?? new Date();
  const payload = parseChallengeToken(input.challengeToken);
  if (!payload) {
    return { ok: false, reason: "invalid" };
  }
  if (payload.ph !== input.phoneE164) {
    return { ok: false, reason: "invalid" };
  }
  if (payload.exp < now.getTime()) {
    return { ok: false, reason: "expired" };
  }
  if (payload.a >= input.maxAttempts) {
    return { ok: false, reason: "attempt_limit" };
  }

  const codeHash = hashOtpCode(input.code.trim());
  const codeBuf = Buffer.from(codeHash);
  const expectedBuf = Buffer.from(payload.h);
  const matches =
    codeBuf.length === expectedBuf.length &&
    timingSafeEqual(codeBuf, expectedBuf);

  if (matches) {
    return { ok: true };
  }

  const attempts = payload.a + 1;
  if (attempts >= input.maxAttempts) {
    return { ok: false, reason: "attempt_limit" };
  }

  return {
    ok: false,
    reason: "invalid",
    nextChallengeToken: signPayload({
      ...payload,
      a: attempts,
    }),
  };
}