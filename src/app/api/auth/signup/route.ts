import { NextResponse } from "next/server";

import {
  checkSignupByIp,
  credentialRateLimitExceededMessage,
} from "@/lib/auth/credential-rate-limits";
import { getClientIpFromRequest } from "@/lib/auth/request-client-ip";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { parseSignupBody } from "@/lib/validation/signup";

const emailVerificationEnabled =
  process.env.ENABLE_EMAIL_VERIFICATION === "true";

export async function POST(request: Request) {
  if (!checkSignupByIp(getClientIpFromRequest(request))) {
    return NextResponse.json(
      { error: credentialRateLimitExceededMessage() },
      { status: 429 },
    );
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseSignupBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 400 },
    );
  }

  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  if (!config) {
    return NextResponse.json(
      { error: "Server setup incomplete" },
      { status: 503 },
    );
  }

  if (config.inviteCodeRequired) {
    if (!parsed.value.inviteCode || parsed.value.inviteCode !== config.inviteCode) {
      return NextResponse.json({ error: "Invalid invite code" }, { status: 403 });
    }
  }

  const existingEmail = await prisma.person.findUnique({
    where: { email: parsed.value.email },
  });
  if (existingEmail) {
    return NextResponse.json(
      { error: "Email already registered", code: "EMAIL_EXISTS" },
      { status: 409 },
    );
  }

  const existingPhone = await prisma.person.findUnique({
    where: { phoneE164: parsed.value.phoneE164 },
  });
  if (existingPhone) {
    return NextResponse.json(
      { error: "Phone already registered", code: "PHONE_EXISTS" },
      { status: 409 },
    );
  }

  const passwordHash = await hashPassword(parsed.value.password);

  const person = await prisma.person.create({
    data: {
      email: parsed.value.email,
      passwordHash,
      displayName: parsed.value.displayName,
      phoneE164: parsed.value.phoneE164,
      postalCode: parsed.value.postalCode,
      emailVerified: emailVerificationEnabled ? null : new Date(),
      roles: {
        create: { role: "member" },
      },
    },
    select: { id: true, email: true },
  });

  return NextResponse.json(
    {
      id: person.id,
      email: person.email,
      emailVerificationRequired: emailVerificationEnabled,
    },
    { status: 201 },
  );
}