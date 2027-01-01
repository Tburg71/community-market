import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";
import { assertCanAddBatchForProduct } from "@/lib/producer/capacity-limits";
import { assertFoodFulfillmentListingAllowed } from "@/lib/product/food-fulfillment-kind";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import type { BatchCreateBody } from "./batch-validation";
import { computeMtoOfferingListingSchedule } from "./batch-schedule";
import { BatchServiceError } from "./service";
import { serializeBatch, type SerializedBatch } from "./serialize";
import type { MtoListingClosePattern } from "./types";

const batchInclude = {
  product: { select: { id: true, name: true } },
  pickupLocation: {
    select: { id: true, label: true, city: true, postalCode: true, state: true },
  },
} as const;

export const CASE3_PRODUCTION_QUANTITY_REQUIRED =
  "On-hand quantity is required when buyers choose pickup day at checkout.";
export const CASE3_PICKUP_DATE_FORBIDDEN =
  "Pickup date is not set at creation for on-hand listings where buyers choose pickup day at checkout.";
export const CASE3_MADE_FOR_PICKUP_FORBIDDEN =
  "Member-chosen handoff date is only for ready-now food listings.";
export const CASE3_LEAD_TIME_MUST_BE_ZERO =
  "On-hand choose-date listings require lead time 0 on the capacity pool.";

function mapBatchCloseToListingPattern(
  closePattern: BatchCreateBody["closePattern"],
): MtoListingClosePattern {
  if (
    closePattern === "24h_before" ||
    closePattern === "12h_before" ||
    closePattern === "explicit"
  ) {
    return "60d_after_open";
  }
  return closePattern as MtoListingClosePattern;
}

export async function createCase3ReadyNowListing(
  producerId: string,
  body: BatchCreateBody,
): Promise<SerializedBatch> {
  if (body.mode !== "batch" || body.memberPicksHandoffDate !== true) {
    throw new BatchServiceError("Invalid Case 3 batch create request.", 422);
  }

  if (body.pickupDate) {
    throw new BatchServiceError(CASE3_PICKUP_DATE_FORBIDDEN, 422);
  }

  if (body.productionQuantity == null || body.productionQuantity < 1) {
    throw new BatchServiceError(CASE3_PRODUCTION_QUANTITY_REQUIRED, 422);
  }

  const product = await prisma.product.findFirst({
    where: { id: body.productId, producerId, status: "active" },
    select: {
      id: true,
      grouping: true,
      foodFulfillmentKind: true,
    },
  });
  if (!product) {
    throw new BatchServiceError("Product not found", 404);
  }

  if (product.grouping !== "food") {
    throw new BatchServiceError(CASE3_MADE_FOR_PICKUP_FORBIDDEN, 422);
  }

  if (product.foodFulfillmentKind === "made_for_pickup") {
    throw new BatchServiceError(CASE3_MADE_FOR_PICKUP_FORBIDDEN, 422);
  }

  const location = await prisma.pickupLocation.findFirst({
    where: {
      id: body.pickupLocationId,
      producerId,
      status: "active",
    },
  });
  if (!location) {
    throw new BatchServiceError("Pickup location not found", 404);
  }

  const pickupHours = parsePickupHoursJson(location.pickupHours);
  if (!pickupHours?.length) {
    throw new BatchServiceError("Pickup location has invalid hours", 422);
  }

  await assertCanAddBatchForProduct(producerId, product.id);

  const now = new Date();
  const listingPattern = mapBatchCloseToListingPattern(body.closePattern);
  let listing;
  try {
    listing = computeMtoOfferingListingSchedule({
      usState: location.state,
      closePattern: listingPattern,
      explicitCloseAt: body.closeAt ? new Date(body.closeAt) : null,
      openAt: body.openAt ? new Date(body.openAt) : null,
      now,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not build listing schedule.";
    throw new BatchServiceError(message, 422);
  }

  const creationEventId = randomUUID();
  const productionQuantity = body.productionQuantity;

  const batch = await prisma.$transaction(async (tx) => {
    await assertFoodFulfillmentListingAllowed(tx, {
      productId: product.id,
      foodFulfillmentKind: product.foodFulfillmentKind,
      intendedMode: "batch",
      sourceOfferingBatchId: null,
    });

    const mtoRows = await tx.batch.count({
      where: {
        creationEventId: { not: creationEventId },
        productId: product.id,
        mode: "made_to_order",
        sourceOfferingBatchId: null,
        archivedAt: null,
        status: { in: ["scheduled", "open", "closed", "ready"] },
      },
    });
    if (mtoRows > 0) {
      throw new BatchServiceError(CASE3_MADE_FOR_PICKUP_FORBIDDEN, 422);
    }

    await tx.batchCapacityPool.create({
      data: {
        creationEventId,
        productionQuantity,
        availableQuantity: productionQuantity,
        leadTimeDays: 0,
        maxUnitsPerPickupDay: body.maxUnitsPerPickupDay ?? null,
        maxPickupDaysAhead: body.maxPickupDaysAhead ?? null,
        listingOpenAt: listing.openAt,
        listingCloseAt: listing.closeAt,
        memberPicksHandoffDate: true,
      },
    });

    return tx.batch.create({
      data: {
        productId: product.id,
        creationEventId,
        pickupLocationId: location.id,
        mode: "batch",
        productionQuantity: null,
        availableQuantity: null,
        leadTimeDays: null,
        maxUnitsPerPickupDay: null,
        maxPickupDaysAhead: null,
        sourceOfferingBatchId: null,
        openAt: listing.openAt,
        closeAt: listing.closeAt,
        readyAt: listing.readyAt,
        effectivePickupWindow: Prisma.DbNull,
        status: listing.status,
        notes: body.notes ?? null,
      },
      include: batchInclude,
    });
  });

  return serializeBatch(batch);
}