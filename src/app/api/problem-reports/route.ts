import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { createMemberProblemReport } from "@/lib/problem-reports/service";
import { createProblemReportBodySchema } from "@/lib/problem-reports/validation";

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = createProblemReportBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const userAgent = request.headers.get("user-agent");

  const result = await createMemberProblemReport(
    auth.userId,
    parsed.data,
    userAgent,
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ id: result.data.id }, { status: 201 });
}