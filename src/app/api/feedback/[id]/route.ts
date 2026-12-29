import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import {
  deleteMemberFeedback,
  patchMemberFeedback,
} from "@/lib/feedback/service";
import { patchFeedbackBodySchema } from "@/lib/feedback/validation";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = patchFeedbackBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await patchMemberFeedback(auth.userId, id, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ id: result.data.id });
}

export async function DELETE(_request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await deleteMemberFeedback(auth.userId, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return new NextResponse(null, { status: 204 });
}