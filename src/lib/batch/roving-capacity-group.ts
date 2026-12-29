import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";
import { ProducerCapacityError } from "@/lib/producer/capacity-errors";
import {
  assertCanAddBatchForProduct,
  countNonTerminalBatchesForProduct,
  resolveProducerCapacityContext,
} from "@/lib/producer/capacity-limits";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import type { RovingMultiBatchBody } from "./batch-validation";
import { computeBatchSchedule, computeMtoOfferingListingSchedule } from "./batch-schedule";
import {
  BATCH_CAP_SKIP_WARNING,
  buildMultiBatchPreview,
  summarizeMultiBatchPreview,
  type MultiBatchPreviewRow,
} from "./multi-batch-preview";
import { deriveSharedGroupCloseAt } from "./capacity-pool";
import { serializeBatch, type SerializedBatch } from "./serialize";
import type { MtoListingClosePattern, PickupDerivedClosePattern } from "./types";
import { BatchServiceError } from "./service";

export type RovingPreviewRow = MultiBatchPreviewRow & {
  pickupLocationId: string;
  locationLabel: string;
};

export type RovingMultiBatchResult = {
  creationEventId: string | null;
  preview: RovingPreviewRow[];
  validCount: number;
  skippedCount: number;
  created: SerializedBatch[];
  poolProductionQuantity: number | null;
  sharedCloseAt: string | null;
};

const batchInclude = {
  product: { select: { id: true, name: true } },
  pickupLocation: {
    select: { id: true, label: true, city: true, postalCode: true, state: true },
  },
} as const;

function applyBatchCapToRovingPreview(
  preview: RovingPreviewRow[],
  baseCount: number,
  limit: number,
): RovingPreviewRow[] {
  let slots = Math.max(0, limit - baseCount);
  return preview.map((row) => {
    if (!row.valid) return row;
    if (slots <= 0) {
      return {
        ...row,
        valid: false,
        warning: BATCH_CAP_SKIP_WARNING,
      };
    }
    slots -= 1;
    return row;
  });
}

async function loadLocationsForRoving(
  producerId: string,
  locationIds: string[],
) {
  if (locationIds.length < 2) {
    throw new BatchServiceError(
      "Select at least two pickup locations for a shared-capacity group.",
      422,
    );
  }

  const uniqueIds = [...new Set(locationIds)];
  if (uniqueIds.length !== locationIds.length) {
    throw new BatchServiceError("Duplicate pickup locations are not allowed.", 422);
  }

  const locations = await prisma.pickupLocation.findMany({
    where: {
      id: { in: uniqueIds },
      producerId,
      status: "active",
    },
  });

  if (locations.length !== uniqueIds.length) {
    throw new BatchServiceError("One or more pickup locations were not found.", 404);
  }

  return locations.map((loc) => {
    const pickupHours = parsePickupHoursJson(loc.pickupHours);
    if (!pickupHours?.length) {
      throw new BatchServiceError(
        `Pickup location ${loc.label ?? loc.city} has invalid hours`,
        422,
      );
    }
    return { location: loc, pickupHours };
  });
}

export function buildRovingBatchPreview(input: {
  body: RovingMultiBatchBody;
  locations: Array<{
    id: string;
    label: string | null;
    city: string;
    pickupHours: import("@/lib/pickup-location/types").PickupHoursWindow[];
    usState: string;
  }>;
  now?: Date;
}): { preview: RovingPreviewRow[]; validCount: number; skippedCount: number; sharedCloseAt: string | null } {
  const now = input.now ?? new Date();
  const sharedOpenAt = input.body.openAt ? new Date(input.body.openAt) : null;
  const rows: RovingPreviewRow[] = [];

  const { fromDate, toDate, frequency } = input.body;
  if (!fromDate || !toDate || !frequency) {
    return { preview: [], validCount: 0, skippedCount: 0, sharedCloseAt: null };
  }

  for (const loc of input.locations) {
    const built = buildMultiBatchPreview({
      fromDate,
      toDate,
      frequency,
      specificDays: input.body.specificDays,
      closePattern: input.body.closePattern as PickupDerivedClosePattern,
      pickupHours: loc.pickupHours,
      usState: loc.usState,
      openAt: sharedOpenAt,
      now,
    });
    for (const row of built.preview) {
      rows.push({
        ...row,
        pickupLocationId: loc.id,
        locationLabel: loc.label ?? loc.city,
      });
    }
  }

  const validCloses = rows
    .filter((r) => r.valid && r.closeAt)
    .map((r) => new Date(r.closeAt!));
  const sharedCloseAt =
    validCloses.length > 0
      ? deriveSharedGroupCloseAt(validCloses).toISOString()
      : null;

  if (sharedCloseAt) {
    for (const row of rows) {
      if (row.valid && row.closeAt) {
        row.closeAt = sharedCloseAt;
      }
    }
  }

  const { validCount, skippedCount } = summarizeMultiBatchPreview(rows);
  return { preview: rows, validCount, skippedCount, sharedCloseAt };
}

export async function createRovingMultiBatches(
  producerId: string,
  body: RovingMultiBatchBody,
): Promise<RovingMultiBatchResult> {
  if (body.mode === "made_to_order") {
    return createRovingMtoOfferings(producerId, body);
  }

  const product = await prisma.product.findFirst({
    where: { id: body.productId, producerId, status: "active" },
  });
  if (!product) {
    throw new BatchServiceError("Product not found", 404);
  }

  const locationBundles = await loadLocationsForRoving(producerId, body.locationIds);
  const locations = locationBundles.map(({ location, pickupHours }) => ({
    id: location.id,
    label: location.label,
    city: location.city,
    pickupHours,
    usState: location.state,
  }));

  const now = new Date();
  const built = buildRovingBatchPreview({ body, locations, now });
  const baseBatchCount = await countNonTerminalBatchesForProduct(product.id);
  const capacityCtx = await resolveProducerCapacityContext(producerId, now);
  const preview = applyBatchCapToRovingPreview(
    built.preview,
    baseBatchCount,
    capacityCtx.batchLimit,
  );
  const { validCount, skippedCount } = summarizeMultiBatchPreview(preview);

  if (body.previewOnly) {
    return {
      creationEventId: null,
      preview,
      validCount,
      skippedCount,
      created: [],
      poolProductionQuantity: body.productionQuantity ?? null,
      sharedCloseAt: built.sharedCloseAt,
    };
  }

  if (validCount === 0) {
    if (built.validCount > 0) {
      throw ProducerCapacityError.batchCap({
        limit: capacityCtx.batchLimit,
        count: baseBatchCount,
        elevated: capacityCtx.elevated,
      });
    }
    throw new BatchServiceError(
      "No valid batches in this range. Adjust dates or close-time pattern.",
      422,
    );
  }

  await assertCanAddBatchForProduct(producerId, product.id);

  const productionQuantity = body.productionQuantity!;
  const creationEventId = randomUUID();
  const sharedOpenAt = body.openAt ? new Date(body.openAt) : null;
  const sharedCloseAt = built.sharedCloseAt
    ? new Date(built.sharedCloseAt)
    : null;

  if (!sharedCloseAt) {
    throw new BatchServiceError("Could not derive group close time.", 422);
  }

  const created: SerializedBatch[] = [];
  const locationById = new Map(
    locationBundles.map(({ location, pickupHours }) => [
      location.id,
      { location, pickupHours },
    ]),
  );

  await prisma.$transaction(async (tx) => {
    await tx.batchCapacityPool.create({
      data: {
        creationEventId,
        productionQuantity,
        availableQuantity: productionQuantity,
      },
    });

    for (const row of preview) {
      if (!row.valid) continue;
      const bundle = locationById.get(row.pickupLocationId);
      if (!bundle) continue;

      let schedule;
      try {
        schedule = computeBatchSchedule({
          pickupDate: row.pickupDate,
          pickupHours: bundle.pickupHours,
          usState: bundle.location.state,
          closePattern: body.closePattern as PickupDerivedClosePattern,
          openAt: sharedOpenAt,
          now,
        });
      } catch {
        continue;
      }

      const batch = await tx.batch.create({
        data: {
          productId: product.id,
          creationEventId,
          pickupLocationId: bundle.location.id,
          mode: "batch",
          productionQuantity: null,
          availableQuantity: null,
          openAt: schedule.openAt,
          closeAt: sharedCloseAt,
          readyAt: schedule.readyAt,
          effectivePickupWindow:
            schedule.effectivePickupWindow as Prisma.InputJsonValue,
          status: schedule.status,
        },
        include: batchInclude,
      });

      created.push(serializeBatch(batch));
    }
  });

  if (created.length === 0) {
    throw new BatchServiceError(
      "No valid batches in this range. Adjust dates or close-time pattern.",
      422,
    );
  }

  return {
    creationEventId,
    preview,
    validCount: created.length,
    skippedCount,
    created,
    poolProductionQuantity: productionQuantity,
    sharedCloseAt: sharedCloseAt.toISOString(),
  };
}

async function createRovingMtoOfferings(
  producerId: string,
  body: RovingMultiBatchBody,
): Promise<RovingMultiBatchResult> {
  const product = await prisma.product.findFirst({
    where: { id: body.productId, producerId, status: "active" },
  });
  if (!product) {
    throw new BatchServiceError("Product not found", 404);
  }

  const locationBundles = await loadLocationsForRoving(producerId, body.locationIds);
  const now = new Date();
  const creationEventId = randomUUID();

  if (body.previewOnly) {
    return {
      creationEventId: null,
      preview: [],
      validCount: locationBundles.length,
      skippedCount: 0,
      created: [],
      poolProductionQuantity: null,
      sharedCloseAt: null,
    };
  }

  await assertCanAddBatchForProduct(producerId, product.id);

  const mtoClosePattern = body.closePattern as unknown as MtoListingClosePattern;
  const leadTimeDays = body.leadTimeDays;
  if (leadTimeDays == null) {
    throw new BatchServiceError("Lead time is required for made-to-order.", 422);
  }

  const firstLocation = locationBundles[0]!.location;
  const listing = computeMtoOfferingListingSchedule({
    usState: firstLocation.state,
    closePattern: mtoClosePattern,
    explicitCloseAt: body.closeAt ? new Date(body.closeAt) : null,
    openAt: body.openAt ? new Date(body.openAt) : null,
    now,
  });

  const created: SerializedBatch[] = [];

  await prisma.$transaction(async (tx) => {
    await tx.batchCapacityPool.create({
      data: {
        creationEventId,
        maxUnitsPerPickupDay: body.maxUnitsPerPickupDay ?? null,
        leadTimeDays,
        listingOpenAt: listing.openAt,
        listingCloseAt: listing.closeAt,
        maxPickupDaysAhead: body.maxPickupDaysAhead ?? null,
      },
    });

    for (const { location } of locationBundles) {
      const offeringListing = computeMtoOfferingListingSchedule({
        usState: location.state,
        closePattern: mtoClosePattern,
        explicitCloseAt: body.closeAt ? new Date(body.closeAt) : null,
        openAt: body.openAt ? new Date(body.openAt) : null,
        now,
      });

      if (offeringListing.closeAt.getTime() !== listing.closeAt.getTime()) {
        throw new BatchServiceError(
          "Listing close time must match across locations in a roving MTO group.",
          422,
        );
      }

      const batch = await tx.batch.create({
        data: {
          productId: product.id,
          creationEventId,
          pickupLocationId: location.id,
          mode: "made_to_order",
          productionQuantity: null,
          availableQuantity: null,
          leadTimeDays,
          maxUnitsPerPickupDay: body.maxUnitsPerPickupDay ?? null,
          maxPickupDaysAhead: body.maxPickupDaysAhead ?? null,
          sourceOfferingBatchId: null,
          openAt: listing.openAt,
          closeAt: listing.closeAt,
          readyAt: listing.readyAt,
          effectivePickupWindow: Prisma.DbNull,
          status: listing.status,
        },
        include: batchInclude,
      });

      created.push(serializeBatch(batch));
    }
  });

  return {
    creationEventId,
    preview: [],
    validCount: created.length,
    skippedCount: 0,
    created,
    poolProductionQuantity: null,
    sharedCloseAt: listing.closeAt.toISOString(),
  };
}