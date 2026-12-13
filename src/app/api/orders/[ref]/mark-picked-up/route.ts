import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { markProducerOrderPickedUp } from "@/lib/order/mark-order-picked-up";
import { OrderServiceError } from "@/lib/order/order-errors";
import { parseSettledAmountBody } from "@/lib/order/settled-amount-validation";

type RouteContext = { params: Promise<{ ref: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;
  const json: unknown = await request.json().catch(() => null);

  try {
    const settled = parseSettledAmountBody(json);
    const result = await markProducerOrderPickedUp(auth.userId, ref, settled);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("mark picked up error", error);
    return NextResponse.json(
      { error: "Could not mark order picked up" },
      { status: 500 },
    );
  }
}