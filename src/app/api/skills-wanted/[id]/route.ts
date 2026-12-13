import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { SkillWantedServiceError } from "@/lib/skill-wanted/errors";
import {
  softDeleteSkillWanted,
  updateSkillWanted,
} from "@/lib/skill-wanted/service";
import { parsePatchSkillWantedBody } from "@/lib/skill-wanted/validation";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = parsePatchSkillWantedBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const entry = await updateSkillWanted(auth.userId, id, parsed.value);
    return NextResponse.json({ entry });
  } catch (error) {
    if (error instanceof SkillWantedServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("skills-wanted PATCH error", error);
    return NextResponse.json({ error: "Could not update skill" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  try {
    const entry = await softDeleteSkillWanted(auth.userId, id);
    return NextResponse.json({ entry });
  } catch (error) {
    if (error instanceof SkillWantedServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("skills-wanted DELETE error", error);
    return NextResponse.json({ error: "Could not remove skill" }, { status: 500 });
  }
}