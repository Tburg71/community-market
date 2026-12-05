import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { cancelMemberOrder } from "@/lib/order/order-cancel";
import { OrderServiceError } from "@/lib/order/order-errors";

type RouteContext = { params: Promise<{ ref: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;

  try {
    const result = await cancelMemberOrder(auth.userId, ref);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    console.error("orders cancel error", error);
    return NextResponse.json(
      { error: "Could not cancel order" },
      { status: 500 },
    );
  }
}