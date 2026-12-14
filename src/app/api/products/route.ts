import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { mapProductPersistenceError } from "@/lib/product/map-product-db-error";
import {
  isProductPublishIntent,
  parseProductCreateBody,
  parseWizardProductBody,
} from "@/lib/product/product-validation";
import { getDeliveryDefaultsForNewProduct } from "@/lib/delivery-config/service";
import {
  createProduct,
  listProducerProducts,
} from "@/lib/product/service";

export async function GET() {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const products = await listProducerProducts(authResult.userId);
  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsedFull = parseProductCreateBody(json);
  if (parsedFull.ok) {
    try {
      const product = await createProduct(
        authResult.userId,
        parsedFull.value,
      );
      return NextResponse.json({ product }, { status: 201 });
    } catch (error) {
      const mapped = mapProductPersistenceError(error);
      if (mapped) {
        logApiRouteError("products POST failed", error);
        return NextResponse.json({ error: mapped.message }, { status: mapped.status });
      }
      const status =
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof (error as { status: unknown }).status === "number"
          ? (error as { status: number }).status
          : 500;
      const message =
        error instanceof Error ? error.message : "Could not create product";
      if (status !== 500) {
        return NextResponse.json({ error: message }, { status });
      }
      logApiRouteError("products POST failed", error);
      return NextResponse.json(
        { error: "Could not create product" },
        { status: 500 },
      );
    }
  }

  if (!isProductPublishIntent(json)) {
    return NextResponse.json(
      { error: "Validation failed", details: parsedFull.error },
      { status: 422 },
    );
  }

  const parsedWizard = parseWizardProductBody(json);
  if (!parsedWizard.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsedWizard.error },
      { status: 422 },
    );
  }

  try {
    const deliveryDefaults = await getDeliveryDefaultsForNewProduct(
      authResult.userId,
    );
    const product = await createProduct(authResult.userId, {
      ...parsedWizard.value,
      publish: true,
      mediaUploadIds: [],
      defaultBatchQuantity: null,
      deliveryAvailable: deliveryDefaults.deliveryAvailable,
      deliveryRadiusZipsOverride: deliveryDefaults.deliveryRadiusZipsOverride,
      deliveryFeeCentsOverride: deliveryDefaults.deliveryFeeCentsOverride,
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const mapped = mapProductPersistenceError(error);
    if (mapped) {
      logApiRouteError("products POST failed", error);
      return NextResponse.json({ error: mapped.message }, { status: mapped.status });
    }
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof (error as { status: unknown }).status === "number"
        ? (error as { status: number }).status
        : 500;
    const message =
      error instanceof Error ? error.message : "Could not create product";
    if (status !== 500) {
      return NextResponse.json({ error: message }, { status });
    }
    logApiRouteError("products POST failed", error);
    return NextResponse.json(
      { error: "Could not create product" },
      { status: 500 },
    );
  }
}