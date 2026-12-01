import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { prisma } from "@/lib/db";
import { parseMemberProfilePatch } from "@/lib/member/member-profile-validation";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const person = await prisma.person.findUnique({
    where: { id: auth.userId },
    select: {
      displayName: true,
      email: true,
      phoneE164: true,
      postalCode: true,
    },
  });

  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ profile: person });
}

export async function PATCH(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseMemberProfilePatch(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const updated = await prisma.person.update({
    where: { id: auth.userId },
    data: {
      ...(parsed.value.displayName !== undefined
        ? { displayName: parsed.value.displayName }
        : {}),
      ...(parsed.value.postalCode !== undefined
        ? { postalCode: parsed.value.postalCode }
        : {}),
    },
    select: {
      displayName: true,
      email: true,
      phoneE164: true,
      postalCode: true,
    },
  });

  return NextResponse.json({ profile: updated });
}