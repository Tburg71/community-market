import { NextResponse } from "next/server";
import { z } from "zod";

import { requireSession } from "@/lib/api/session-auth";
import {
  deleteMemberKeywordAlert,
  getMemberKeywordAlertDetail,
  patchMemberKeywordAlert,
} from "@/lib/keyword-alert/service";

const patchSchema = z.object({
  status: z.enum(["active", "paused"]),
});

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await getMemberKeywordAlertDetail(auth.userId, id);
  if (!result.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    alert: result.alert,
    recentMatches: result.recentMatches,
  });
}

export async function PATCH(request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await patchMemberKeywordAlert(
    auth.userId,
    id,
    parsed.data.status,
  );
  if (!result.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ alert: result.alert });
}

export async function DELETE(_request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await deleteMemberKeywordAlert(auth.userId, id);
  if (!result.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}