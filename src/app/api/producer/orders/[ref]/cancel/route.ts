import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { OrderServiceError } from "@/lib/order/order-errors";
import { cancelProducerOrder } from "@/lib/order/producer-order-cancel";

type RouteContext = { params: Promise<{ ref: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;
  let reason: string | null = null;
  try {
    const json: unknown = await request.json().catch(() => ({}));
    if (
      typeof json === "object" &&
      json !== null &&
      "reason" in json &&
      typeof (json as { reason?: string }).reason === "string"
    ) {
      reason = (json as { reason: string }).reason;
    }
  } catch {
    reason = null;
  }

  try {
    const result = await cancelProducerOrder(auth.userId, ref, reason);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("producer order cancel error", error);
    return NextResponse.json(
      { error: "Could not cancel order" },
      { status: 500 },
    );
  }
}