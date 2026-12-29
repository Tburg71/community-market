import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { patchMemberOrder } from "@/lib/order/order-edit";
import { parsePatchMemberOrderBody } from "@/lib/order/order-edit-validation";
import { loadMemberOrderDetail } from "@/lib/order/order-detail-service";
import { OrderServiceError } from "@/lib/order/order-errors";

type RouteContext = { params: Promise<{ ref: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;
  const order = await loadMemberOrderDetail(auth.userId, ref);
  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ order });
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = parsePatchMemberOrderBody(json);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await patchMemberOrder(auth.userId, ref, parsed.data);
    const order = await loadMemberOrderDetail(auth.userId, ref);
    if (!order) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ ...result, order });
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("orders patch error", error);
    return NextResponse.json(
      { error: "Could not update order" },
      { status: 500 },
    );
  }
}