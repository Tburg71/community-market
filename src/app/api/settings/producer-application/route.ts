import { NextResponse } from "next/server";
import { z } from "zod";

import { requireSession } from "@/lib/api/session-auth";
import { auth } from "@/lib/auth";
import {
  getMemberProducerApplicationStatus,
  submitProducerApplication,
} from "@/lib/producer-application/service";

const submitSchema = z.object({
  note: z.string().max(500).optional(),
});

export async function GET() {
  const sessionAuth = await requireSession();
  if (!sessionAuth.ok) return sessionAuth.response;

  const session = await auth();
  const status = await getMemberProducerApplicationStatus(
    sessionAuth.userId,
    session?.user?.roles,
  );

  return NextResponse.json({ status });
}

export async function POST(request: Request) {
  const sessionAuth = await requireSession();
  if (!sessionAuth.ok) return sessionAuth.response;

  const json: unknown = await request.json().catch(() => ({}));
  const parsed = submitSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const session = await auth();
  const result = await submitProducerApplication(
    sessionAuth.userId,
    session?.user?.roles,
    parsed.data.note,
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    { applicationId: result.data.applicationId },
    { status: 201 },
  );
}