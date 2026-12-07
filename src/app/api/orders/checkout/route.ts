import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { loadCheckoutContext } from "@/lib/order/checkout-context";

export async function GET(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");
  const batchId = searchParams.get("batchId");
  const saleChannelParam = searchParams.get("saleChannel");
  const saleChannel =
    saleChannelParam === "trade" ? ("trade" as const) : ("buy_now" as const);

  if (!productId || !batchId) {
    return NextResponse.json(
      { error: "productId and batchId are required" },
      { status: 400 },
    );
  }

  const context = await loadCheckoutContext(
    auth.userId,
    productId,
    batchId,
    saleChannel,
  );
  if (!context) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ checkout: context });
}