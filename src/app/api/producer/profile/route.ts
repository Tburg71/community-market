import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import {
  getOrCreateProducerProfileSettings,
  ProducerProfileError,
  updateProducerProfile,
} from "@/lib/producer-profile/service";
import { parseProducerProfilePatch } from "@/lib/producer-profile/validation";

export async function GET() {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  try {
    const profile = await getOrCreateProducerProfileSettings(authResult.userId);
    return NextResponse.json({ profile });
  } catch (error) {
    if (error instanceof ProducerProfileError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logApiRouteError("producer profile GET failed", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseProducerProfilePatch(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const profile = await updateProducerProfile(
      authResult.userId,
      parsed.value,
    );
    return NextResponse.json({ profile });
  } catch (error) {
    if (error instanceof ProducerProfileError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logApiRouteError("producer profile PATCH failed", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}