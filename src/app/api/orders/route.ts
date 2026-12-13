import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { createMemberProductOrder } from "@/lib/order/order-create";
import { OrderServiceError } from "@/lib/order/order-errors";
import { createMemberSkillsTradeOrder } from "@/lib/order/skills-trade-create";
import {
  isSkillsTradeOrderBody,
  parseCreateOrderBody,
} from "@/lib/order/order-validation";

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseCreateOrderBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const result = isSkillsTradeOrderBody(parsed.value)
      ? await createMemberSkillsTradeOrder(auth.userId, parsed.value)
      : await createMemberProductOrder(auth.userId, parsed.value);
    return NextResponse.json(
      { order: result.summary, ref: result.orderId },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("orders POST error", error);
    return NextResponse.json(
      { error: "Could not create order" },
      { status: 500 },
    );
  }
}