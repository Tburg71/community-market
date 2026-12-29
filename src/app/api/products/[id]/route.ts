import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { parseProductPatchBody } from "@/lib/product/product-validation";
import { isProducerCapacityError } from "@/lib/producer/capacity-errors";
import {
  deleteProduct,
  getProducerProduct,
  patchProduct,
} from "@/lib/product/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const product = await getProducerProduct(authResult.userId, id);
  if (!product) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ product });
}

export async function PATCH(request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = parseProductPatchBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const product = await patchProduct(
      authResult.userId,
      id,
      parsed.value,
    );
    if (!product) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (error) {
    if (isProducerCapacityError(error)) {
      return NextResponse.json(error.toJson(), { status: 422 });
    }
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof (error as { status: unknown }).status === "number"
        ? (error as { status: number }).status
        : 500;
    const message =
      error instanceof Error ? error.message : "Could not update product";
    if (status !== 500) {
      return NextResponse.json({ error: message }, { status });
    }
    logApiRouteError("products PATCH failed", error);
    return NextResponse.json({ error: "Could not update product" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const result = await deleteProduct(authResult.userId, id);
  if (result.status === 404) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}