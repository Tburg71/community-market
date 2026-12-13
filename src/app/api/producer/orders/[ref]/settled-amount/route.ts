import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { updateProducerOrderSettledAmount } from "@/lib/order/mark-order-picked-up";
import { OrderServiceError } from "@/lib/order/order-errors";
import { parseSettledAmountBody } from "@/lib/order/settled-amount-validation";

type RouteContext = { params: Promise<{ ref: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;
  const json: unknown = await request.json().catch(() => null);

  try {
    const settled = parseSettledAmountBody(json);
    const result = await updateProducerOrderSettledAmount(
      auth.userId,
      ref,
      settled,
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("update settled amount error", error);
    return NextResponse.json(
      { error: "Could not update settled amount" },
      { status: 500 },
    );
  }
}