import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";
import { requireProducerAccess } from "@/lib/api/producer-auth";
import { duplicateProduct } from "@/lib/product/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  try {
    const product = await duplicateProduct(authResult.userId, id);
    if (!product) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ productId: product.id, product });
  } catch (error) {
    logApiRouteError("products duplicate failed", error);
    return NextResponse.json(
      { error: "Could not duplicate product" },
      { status: 500 },
    );
  }
}