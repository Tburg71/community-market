import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { SkillWantedServiceError } from "@/lib/skill-wanted/errors";
import { createSkillWanted } from "@/lib/skill-wanted/service";
import { parseCreateSkillWantedBody } from "@/lib/skill-wanted/validation";

export async function POST(request: Request) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseCreateSkillWantedBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const entry = await createSkillWanted(auth.userId, parsed.value);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    if (error instanceof SkillWantedServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("skills-wanted POST error", error);
    return NextResponse.json(
      { error: "Could not create skill" },
      { status: 500 },
    );
  }
}