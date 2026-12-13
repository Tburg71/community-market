import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { confirmBuyerOrderReceipt } from "@/lib/order/confirm-order-receipt";
import { OrderServiceError } from "@/lib/order/order-errors";

type RouteContext = { params: Promise<{ ref: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;

  try {
    const result = await confirmBuyerOrderReceipt(auth.userId, ref);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("confirm receipt error", error);
    return NextResponse.json(
      { error: "Could not confirm receipt" },
      { status: 500 },
    );
  }
}