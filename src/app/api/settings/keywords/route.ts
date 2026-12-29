import { NextResponse } from "next/server";
import { z } from "zod";

import { requireSession } from "@/lib/api/session-auth";
import {
  createMemberKeywordAlert,
  listMemberKeywordAlerts,
} from "@/lib/keyword-alert/service";

const createSchema = z.object({
  keyword: z.string(),
});

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const alerts = await listMemberKeywordAlerts(auth.userId);
  return NextResponse.json({ alerts });
}

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await createMemberKeywordAlert(
    auth.userId,
    parsed.data.keyword,
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ alert: result.alert }, { status: 201 });
}