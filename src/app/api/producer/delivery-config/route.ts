import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import {
  getProducerDeliveryConfig,
  patchProducerDeliveryConfig,
} from "@/lib/delivery-config/service";
import { parseDeliveryConfigPatch } from "@/lib/delivery-config/validation";

export async function GET() {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const config = await getProducerDeliveryConfig(authResult.userId);
  return NextResponse.json({ config });
}

export async function PATCH(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseDeliveryConfigPatch(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  if (
    parsed.value.deliveryAvailableDefault === undefined &&
    parsed.value.deliveryRadiusZips === undefined &&
    parsed.value.deliveryFeeCents === undefined
  ) {
    return NextResponse.json(
      { error: "No fields to update" },
      { status: 422 },
    );
  }

  try {
    const config = await patchProducerDeliveryConfig(
      authResult.userId,
      parsed.value,
    );
    return NextResponse.json({ config });
  } catch (error) {
    logApiRouteError("producer delivery-config PATCH failed", error);
    return NextResponse.json(
      { error: "Could not update delivery defaults" },
      { status: 500 },
    );
  }
}