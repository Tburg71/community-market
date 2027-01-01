import { BatchStatus, Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";
import { ProducerCapacityError } from "@/lib/producer/capacity-errors";
import {
  assertCanAddBatchForProduct,
  countNonTerminalBatchesForProduct,
  resolveProducerCapacityContext,
} from "@/lib/producer/capacity-limits";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import {
  computeBatchSchedule,
  computeMtoOfferingListingSchedule,
  zonedDateTimeToUtc,
} from "./batch-schedule";
import type { MtoListingClosePattern } from "./types";
import type {
  BatchCreateBody,
  BatchPatchBody,
  MultiBatchBody,
  WizardBatchBody,
} from "./batch-validation";
import { isRovingMultiBatchBody } from "./batch-validation";
import {
  BATCH_CAP_SKIP_WARNING,
  buildMultiBatchPreview,
  summarizeMultiBatchPreview,
  type MultiBatchPreviewRow,
} from "./multi-batch-preview";
import { serializeBatch, type SerializedBatch } from "./serialize";
import { isMtoOfferingBatch } from "./mto-slice";
import {
  sortProducerBatchGroupList,
} from "./producer-batch-display";
import { timezoneForUsState } from "./state-timezone";
import {
  allProducerBatchesArchivable,
  allProducerBatchesDeletable,
  canArchiveProducerBatch,
  canDeleteProducerBatch,
  producerVisibleBatchWhere,
  type ProducerBatchRetentionInput,
} from "./producer-batch-retention";
import { resolveProducerBatchRetentionForDetail } from "./producer-batch-order-scope";
import {
  BATCH_MODE_IMMUTABLE_MESSAGE,
  BATCH_CLOSE_IN_PAST_MESSAGE,
  BATCH_PICKUP_IN_PAST_MESSAGE,
} from "./types";

function applyBatchCapToPreview(
  preview: MultiBatchPreviewRow[],
  baseCount: number,
  limit: number,
): MultiBatchPreviewRow[] {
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

export class BatchServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "BatchServiceError";
  }
}

function initialAvailableQuantity(
  mode: BatchCreateBody["mode"],
  productionQuantity: number | null | undefined,
): number | null {
  if (mode === "made_to_order") {
    return null;
  }
  return productionQuantity ?? null;
}

function mapScheduleError(error: unknown): never {
  const message = error instanceof Error ? error.message : "Invalid batch schedule";
  if (
    message === BATCH_CLOSE_IN_PAST_MESSAGE ||
    message === BATCH_PICKUP_IN_PAST_MESSAGE
  ) {
    throw new BatchServiceError(message, 422);
  }
  throw new BatchServiceError(message, 422);
}

export type MultiBatchResult = {
  creationEventId: string | null;
  preview: MultiBatchPreviewRow[];
  validCount: number;
  skippedCount: number;
  created: SerializedBatch[];
};

async function loadProductAndLocation(
  producerId: string,
  productId: string,
  pickupLocationId: string,
) {
  const [product, location] = await Promise.all([
    prisma.product.findFirst({
      where: { id: productId, producerId, status: "active" },
    }),
    prisma.pickupLocation.findFirst({
      where: {
        id: pickupLocationId,
        producerId,
        status: "active",
      },
    }),
  ]);

  if (!product) {
    throw new BatchServiceError("Product not found", 404);
  }
  if (!location) {
    throw new BatchServiceError("Pickup location not found", 404);
  }

  const pickupHours = parsePickupHoursJson(location.pickupHours);
  if (!pickupHours?.length) {
    throw new BatchServiceError("Pickup location has invalid hours", 422);
  }

  return { product, location, pickupHours };
}

const batchInclude = {
  product: { select: { id: true, name: true } },
  pickupLocation: {
    select: { id: true, label: true, city: true, postalCode: true, state: true },
  },
} as const;

export async function createBatch(
  producerId: string,
  body: BatchCreateBody,
  options?: { creationEventId?: string },
): Promise<SerializedBatch> {
  if (body.mode === "batch" && body.memberPicksHandoffDate === true) {
    const { createCase3ReadyNowListing } = await import("./case3-batch-create");
    return createCase3ReadyNowListing(producerId, body);
  }

  const { product, location, pickupHours } = await loadProductAndLocation(
    producerId,
    body.productId,
    body.pickupLocationId,
  );

  const now = new Date();
  const availableQuantity = initialAvailableQuantity(
    body.mode,
    body.productionQuantity,
  );

  await assertCanAddBatchForProduct(producerId, product.id);

  let schedule: {
    openAt: Date;
    closeAt: Date;
    readyAt: Date;
    effectivePickupWindow: Prisma.InputJsonValue | typeof Prisma.DbNull;
    pickupWindowOverride?: Prisma.InputJsonValue;
    status: BatchStatus;
    leadTimeDays: number | null;
    maxUnitsPerPickupDay: number | null;
    maxPickupDaysAhead: number | null;
  };

  if (body.mode === "made_to_order") {
    try {
      const listing = computeMtoOfferingListingSchedule({
        usState: location.state,
        closePattern: body.closePattern as MtoListingClosePattern,
        explicitCloseAt: body.closeAt ? new Date(body.closeAt) : null,
        openAt: body.openAt ? new Date(body.openAt) : null,
        now,
      });
      schedule = {
        openAt: listing.openAt,
        closeAt: listing.closeAt,
        readyAt: listing.readyAt,
        effectivePickupWindow: Prisma.DbNull,
        status: listing.status,
        leadTimeDays: body.leadTimeDays!,
        maxUnitsPerPickupDay: body.maxUnitsPerPickupDay ?? null,
        maxPickupDaysAhead: body.maxPickupDaysAhead ?? null,
      };
    } catch (error) {
      mapScheduleError(error);
    }
  } else {
    try {
      const dated = computeBatchSchedule({
        pickupDate: body.pickupDate!,
        pickupHours,
        usState: location.state,
        closePattern: body.closePattern as "24h_before" | "12h_before" | "explicit",
        explicitCloseAt: body.closeAt ? new Date(body.closeAt) : null,
        pickupWindowOverride: body.pickupWindowOverride ?? null,
        openAt: body.openAt ? new Date(body.openAt) : null,
        now,
      });
      schedule = {
        openAt: dated.openAt,
        closeAt: dated.closeAt,
        readyAt: dated.readyAt,
        effectivePickupWindow:
          dated.effectivePickupWindow as Prisma.InputJsonValue,
        pickupWindowOverride: dated.pickupWindowOverride
          ? (dated.pickupWindowOverride as Prisma.InputJsonValue)
          : undefined,
        status: dated.status,
        leadTimeDays: null,
        maxUnitsPerPickupDay: null,
        maxPickupDaysAhead: null,
      };
    } catch (error) {
      mapScheduleError(error);
    }
  }

  const batch = await prisma.batch.create({
    data: {
      productId: product.id,
      creationEventId: options?.creationEventId ?? randomUUID(),
      pickupLocationId: location.id,
      mode: body.mode,
      productionQuantity:
        body.mode === "batch" ? body.productionQuantity! : null,
      availableQuantity,
      leadTimeDays: schedule.leadTimeDays,
      maxUnitsPerPickupDay: schedule.maxUnitsPerPickupDay,
      maxPickupDaysAhead: schedule.maxPickupDaysAhead,
      sourceOfferingBatchId: null,
      openAt: schedule.openAt,
      closeAt: schedule.closeAt,
      readyAt: schedule.readyAt,
      effectivePickupWindow: schedule.effectivePickupWindow,
      pickupWindowOverride: schedule.pickupWindowOverride,
      status: schedule.status,
      notes: body.notes ?? null,
    },
    include: batchInclude,
  });

  return serializeBatch(batch);
}

function parseYmd(ymd: string): { year: number; month: number; day: number } {
  const [year, month, day] = ymd.split("-").map(Number);
  return { year, month, day };
}

function buildSingleLocationMtoListingSchedule(
  body: MultiBatchBody,
  usState: string,
  now: Date,
) {
  const timeZone = timezoneForUsState(usState);
  const fromParts = parseYmd(body.fromDate!);
  const toParts = parseYmd(body.toDate!);
  const defaultOpenAt = zonedDateTimeToUtc(
    fromParts.year,
    fromParts.month,
    fromParts.day,
    0,
    0,
    timeZone,
  );
  const openAtInput = body.openAt ? new Date(body.openAt) : defaultOpenAt;
  const explicitCloseAt = body.closeAt
    ? new Date(body.closeAt)
    : zonedDateTimeToUtc(
        toParts.year,
        toParts.month,
        toParts.day,
        23,
        59,
        timeZone,
      );

  return computeMtoOfferingListingSchedule({
    usState,
    closePattern: "explicit",
    explicitCloseAt,
    openAt: openAtInput,
    now,
  });
}

async function createSingleLocationMtoOffering(
  producerId: string,
  body: MultiBatchBody,
): Promise<MultiBatchResult> {
  if (!body.pickupLocationId || !body.fromDate || !body.toDate) {
    throw new BatchServiceError("Invalid made-to-order request", 422);
  }
  if (body.leadTimeDays == null) {
    throw new BatchServiceError("Lead time is required for made-to-order.", 422);
  }

  const { location } = await loadProductAndLocation(
    producerId,
    body.productId,
    body.pickupLocationId,
  );

  const now = new Date();
  let listing: ReturnType<typeof buildSingleLocationMtoListingSchedule>;
  try {
    listing = buildSingleLocationMtoListingSchedule(body, location.state, now);
  } catch (error) {
    mapScheduleError(error);
  }

  const previewRow: MultiBatchPreviewRow = {
    pickupDate: body.fromDate,
    dayOfWeek: "monday",
    valid: true,
    warning: null,
    error: null,
    openAt: listing.openAt.toISOString(),
    closeAt: listing.closeAt.toISOString(),
    pickupStart: null,
    pickupEnd: null,
  };

  if (body.previewOnly) {
    return {
      creationEventId: null,
      preview: [previewRow],
      validCount: 1,
      skippedCount: 0,
      created: [],
    };
  }

  await assertCanAddBatchForProduct(producerId, body.productId);

  const created = await createBatch(producerId, {
    productId: body.productId,
    pickupLocationId: body.pickupLocationId,
    mode: "made_to_order",
    productionQuantity: null,
    leadTimeDays: body.leadTimeDays,
    maxUnitsPerPickupDay: body.maxUnitsPerPickupDay ?? null,
    maxPickupDaysAhead: body.maxPickupDaysAhead ?? null,
    closePattern: "explicit",
    closeAt: listing.closeAt.toISOString(),
    openAt: listing.openAt.toISOString(),
    pickupDate: undefined,
    pickupWindowOverride: null,
    notes: null,
  });

  return {
    creationEventId: created.creationEventId,
    preview: [previewRow],
    validCount: 1,
    skippedCount: 0,
    created: [created],
  };
}

export async function createMultiBatches(
  producerId: string,
  body: MultiBatchBody,
): Promise<MultiBatchResult> {
  if (isRovingMultiBatchBody(body)) {
    const { createRovingMultiBatches } = await import("./roving-capacity-group");
    const roving = await createRovingMultiBatches(producerId, body);
    return {
      creationEventId: roving.creationEventId,
      preview: roving.preview,
      validCount: roving.validCount,
      skippedCount: roving.skippedCount,
      created: roving.created,
    };
  }

  if (body.mode === "made_to_order") {
    return createSingleLocationMtoOffering(producerId, body);
  }

  if (!body.pickupLocationId || !body.fromDate || !body.toDate || !body.frequency) {
    throw new BatchServiceError("Invalid multi-batch request", 422);
  }

  const legacyBody = {
    ...body,
    pickupLocationId: body.pickupLocationId,
    fromDate: body.fromDate,
    toDate: body.toDate,
    frequency: body.frequency,
    closePattern:
      body.closePattern === "24h_before" || body.closePattern === "12h_before"
        ? body.closePattern
        : ("24h_before" as const),
  };

  const { product, location, pickupHours } = await loadProductAndLocation(
    producerId,
    legacyBody.productId,
    legacyBody.pickupLocationId,
  );

  const now = new Date();
  const sharedOpenAt = body.openAt ? new Date(body.openAt) : null;
  const built = buildMultiBatchPreview({
    fromDate: legacyBody.fromDate,
    toDate: legacyBody.toDate,
    frequency: legacyBody.frequency,
    specificDays: legacyBody.specificDays,
    closePattern: legacyBody.closePattern,
    pickupHours,
    usState: location.state,
    openAt: sharedOpenAt,
    now,
  });
  const baseBatchCount = await countNonTerminalBatchesForProduct(product.id);
  const capacityCtx = await resolveProducerCapacityContext(producerId, now);
  const preview = applyBatchCapToPreview(
    built.preview,
    baseBatchCount,
    capacityCtx.batchLimit,
  );
  const { validCount, skippedCount } = summarizeMultiBatchPreview(preview);

  if (legacyBody.previewOnly) {
    return {
      creationEventId: null,
      preview,
      validCount,
      skippedCount,
      created: [],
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

  const creationEventId = randomUUID();
  const created: SerializedBatch[] = [];

  await prisma.$transaction(async (tx) => {
    for (const row of preview) {
      if (!row.valid) continue;

      let schedule;
      try {
        schedule = computeBatchSchedule({
          pickupDate: row.pickupDate,
          pickupHours,
          usState: location.state,
          closePattern: legacyBody.closePattern,
          openAt: sharedOpenAt,
          now,
        });
      } catch {
        continue;
      }

      const availableQuantity = initialAvailableQuantity(
        body.mode,
        body.productionQuantity,
      );

      const batch = await tx.batch.create({
        data: {
          productId: product.id,
          creationEventId,
          pickupLocationId: location.id,
          mode: body.mode,
          productionQuantity:
            body.mode === "batch"
              ? body.productionQuantity!
              : body.productionQuantity ?? null,
          availableQuantity,
          openAt: schedule.openAt,
          closeAt: schedule.closeAt,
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
  };
}

export type BatchGroupSummary = {
  creationEventId: string;
  product: { id: string; name: string };
  createdAt: string;
  dateRangeLabel: string;
  batches: (SerializedBatch & { orderCount: number })[];
  totalOrders: number;
  capacityPool: {
    productionQuantity: number | null;
    availableQuantity: number | null;
    maxUnitsPerPickupDay: number | null;
    memberPicksHandoffDate: boolean;
  } | null;
};

export async function getProducerBatchGroup(
  producerId: string,
  creationEventId: string,
): Promise<BatchGroupSummary | null> {
  const batchesUnsorted = await prisma.batch.findMany({
    where: {
      creationEventId,
      product: { producerId },
      ...producerVisibleBatchWhere,
    },
    include: {
      ...batchInclude,
      _count: { select: { orders: true } },
    },
  });

  if (batchesUnsorted.length === 0) return null;

  const batches = sortProducerBatchGroupList(batchesUnsorted);

  const product = batches[0].product;
  if (!product) return null;

  const usState = batches[0].pickupLocation?.state ?? "IL";
  const timeZone = timezoneForUsState(usState);

  const formatPickupInstant = (instant: Date) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(instant);

  const datedBatches = batches.filter(
    (batch) => !isMtoOfferingBatch(batch),
  );
  const firstPickup = pickupWindowStart(
    datedBatches[0]?.effectivePickupWindow,
  );
  const lastPickup = pickupWindowStart(
    datedBatches[datedBatches.length - 1]?.effectivePickupWindow,
  );

  const dateRangeLabel =
    datedBatches.length === 1 && firstPickup
      ? formatPickupInstant(firstPickup)
      : firstPickup && lastPickup
        ? `${formatPickupInstant(firstPickup)} – ${formatPickupInstant(lastPickup)}`
        : "Batch group";

  const serialized = batches.map((batch) => ({
    ...serializeBatch(batch),
    orderCount: batch._count.orders,
  }));

  const totalOrders = serialized.reduce((sum, b) => sum + b.orderCount, 0);

  const pool = await prisma.batchCapacityPool.findUnique({
    where: { creationEventId },
    select: {
      productionQuantity: true,
      availableQuantity: true,
      maxUnitsPerPickupDay: true,
      memberPicksHandoffDate: true,
    },
  });

  return {
    creationEventId,
    product: { id: product.id, name: product.name },
    createdAt: batches[0].createdAt.toISOString(),
    dateRangeLabel,
    batches: serialized,
    totalOrders,
    capacityPool: pool
      ? {
          productionQuantity: pool.productionQuantity,
          availableQuantity: pool.availableQuantity,
          maxUnitsPerPickupDay: pool.maxUnitsPerPickupDay,
          memberPicksHandoffDate: pool.memberPicksHandoffDate,
        }
      : null,
  };
}

export async function cancelProducerBatchGroup(
  producerId: string,
  creationEventId: string,
): Promise<{
  cancelledCount: number;
  skippedCount: number;
  ordersCancelled: number;
  queueEntriesCancelled: number;
  auctionsCancelled: number;
  membersNotified: number;
}> {
  const batches = await prisma.batch.findMany({
    where: {
      creationEventId,
      product: { producerId },
      ...producerVisibleBatchWhere,
    },
    select: { id: true, status: true },
  });

  if (batches.length === 0) {
    throw new BatchServiceError("Batch group not found", 404);
  }

  const { cancelProducerBatch } = await import("./batch-control");

  let cancelledCount = 0;
  let skippedCount = 0;
  let ordersCancelled = 0;
  let queueEntriesCancelled = 0;
  let auctionsCancelled = 0;
  let membersNotified = 0;

  for (const row of batches) {
    try {
      const result = await cancelProducerBatch(producerId, row.id);
      if (result.alreadyCancelled) {
        skippedCount += 1;
        continue;
      }
      if (result.batch.status === "cancelled") {
        cancelledCount += 1;
        ordersCancelled += result.ordersCancelled;
        queueEntriesCancelled += result.queueEntriesCancelled;
        auctionsCancelled += result.auctionsCancelled;
        membersNotified += result.membersNotified;
      }
    } catch (error) {
      if (
        error instanceof BatchServiceError &&
        error.status === 422
      ) {
        skippedCount += 1;
        continue;
      }
      throw error;
    }
  }

  return {
    cancelledCount,
    skippedCount,
    ordersCancelled,
    queueEntriesCancelled,
    auctionsCancelled,
    membersNotified,
  };
}

async function loadProducerBatchGroupRetentionRows(
  producerId: string,
  creationEventId: string,
): Promise<
  Array<
    ProducerBatchRetentionInput & {
      id: string;
      sourceOfferingBatchId: string | null;
    }
  >
> {
  const batches = await prisma.batch.findMany({
    where: {
      creationEventId,
      product: { producerId },
      ...producerVisibleBatchWhere,
    },
    select: {
      id: true,
      status: true,
      archivedAt: true,
      sourceOfferingBatchId: true,
      _count: { select: { orders: true } },
    },
  });

  if (batches.length === 0) {
    throw new BatchServiceError("Batch group not found", 404);
  }

  return batches.map((row) => ({
    id: row.id,
    status: row.status,
    archivedAt: row.archivedAt,
    sourceOfferingBatchId: row.sourceOfferingBatchId,
    orderCount: row._count.orders,
  }));
}

export async function deleteProducerBatchGroup(
  producerId: string,
  creationEventId: string,
): Promise<{ deletedCount: number }> {
  const rows = await loadProducerBatchGroupRetentionRows(
    producerId,
    creationEventId,
  );

  if (!allProducerBatchesDeletable(rows)) {
    const ineligible = rows.length - rows.filter(canDeleteProducerBatch).length;
    throw new BatchServiceError(
      ineligible === rows.length
        ? "No batches in this group can be deleted."
        : `${ineligible} of ${rows.length} batches cannot be deleted. Delete only works when every batch has zero orders and is scheduled, open, or cancelled. Manage ineligible batches individually from the batch screen.`,
      422,
    );
  }

  const ordered = [...rows].sort((a, b) => {
    const aSlice = a.sourceOfferingBatchId != null ? 0 : 1;
    const bSlice = b.sourceOfferingBatchId != null ? 0 : 1;
    return aSlice - bSlice;
  });

  await prisma.$transaction(async (tx) => {
    for (const row of ordered) {
      await deleteProducerBatchInTransaction(tx, row.id);
    }
    await tx.batchCapacityPool
      .delete({ where: { creationEventId } })
      .catch(() => {
        /* no pool row */
      });
  });

  return { deletedCount: rows.length };
}

export async function archiveProducerBatchGroup(
  producerId: string,
  creationEventId: string,
): Promise<{ archivedCount: number }> {
  const rows = await loadProducerBatchGroupRetentionRows(
    producerId,
    creationEventId,
  );

  if (!allProducerBatchesArchivable(rows)) {
    const archivable = rows.filter(canArchiveProducerBatch).length;
    const ineligible = rows.length - archivable;
    throw new BatchServiceError(
      archivable === 0
        ? "No batches in this group can be archived. Batches with zero orders that are still scheduled or open must be deleted instead."
        : `${ineligible} of ${rows.length} batches cannot be archived. Archive all only works when every batch qualifies — use Delete all for groups where every batch has zero orders, or manage mixed groups batch by batch.`,
      422,
    );
  }

  const archivedAt = new Date();
  await prisma.$transaction(
    rows.map((row) =>
      prisma.batch.update({
        where: { id: row.id },
        data: { archivedAt },
      }),
    ),
  );

  return { archivedCount: rows.length };
}

export async function createWizardBatch(
  producerId: string,
  body: WizardBatchBody,
): Promise<SerializedBatch> {
  return createBatch(producerId, {
    productId: body.productId,
    pickupLocationId: body.pickupLocationId,
    mode: body.mode,
    productionQuantity: body.productionQuantity,
    pickupDate: body.pickupDate,
    leadTimeDays: body.leadTimeDays,
    maxUnitsPerPickupDay: body.maxUnitsPerPickupDay,
    maxPickupDaysAhead: body.maxPickupDaysAhead,
    closePattern: body.closePattern,
    closeAt: body.closeAt ?? null,
    pickupWindowOverride: null,
    openAt: null,
    notes: null,
  });
}

export async function listProducerBatches(
  producerId: string,
): Promise<SerializedBatch[]> {
  const batches = await prisma.batch.findMany({
    where: { product: { producerId }, ...producerVisibleBatchWhere },
    orderBy: [{ openAt: "desc" }],
    include: batchInclude,
  });
  return batches.map(serializeBatch);
}

export async function getProducerBatch(
  producerId: string,
  batchId: string,
): Promise<SerializedBatch | null> {
  const batch = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: batchInclude,
  });
  if (!batch) return null;
  return serializeBatch(batch);
}

export async function patchProducerBatch(
  producerId: string,
  batchId: string,
  body: BatchPatchBody,
): Promise<SerializedBatch> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: { product: true },
  });
  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  if (
    body.mode != null &&
    body.mode !== existing.mode &&
    existing.status !== "scheduled"
  ) {
    throw new BatchServiceError(BATCH_MODE_IMMUTABLE_MESSAGE, 422);
  }

  if (
    existing.status === "cancelled" ||
    existing.status === "picked_up"
  ) {
    throw new BatchServiceError(
      "This batch can no longer be updated.",
      422,
    );
  }

  const data: Prisma.BatchUpdateInput = {};

  if (body.notes !== undefined) {
    data.notes = body.notes;
  }
  if (body.paused !== undefined) {
    data.paused = body.paused;
  }

  if (body.mode != null && existing.status === "scheduled") {
    data.mode = body.mode;
  }

  if (body.productionQuantity !== undefined) {
    if (existing.status !== "scheduled" && existing.status !== "open") {
      throw new BatchServiceError(
        "Quantity can only be changed before the batch closes.",
        422,
      );
    }
    const mode = body.mode ?? existing.mode;
    if (mode === "batch") {
      if (body.productionQuantity == null || body.productionQuantity < 1) {
        throw new BatchServiceError(
          "Quantity is required for batch mode",
          422,
        );
      }
      data.productionQuantity = body.productionQuantity;
      if (existing.status === "scheduled") {
        data.availableQuantity = body.productionQuantity;
      }
    } else if (existing.sourceOfferingBatchId == null) {
      throw new BatchServiceError(
        "Made-to-order offering capacity is derived from the listing window and per-day cap.",
        422,
      );
    }
  }

  const batch = await prisma.batch.update({
    where: { id: batchId },
    data,
    include: batchInclude,
  });

  return serializeBatch(batch);
}

async function deleteProducerBatchInTransaction(
  tx: import("@prisma/client").Prisma.TransactionClient,
  batchId: string,
): Promise<void> {
  const existing = await tx.batch.findUnique({
    where: { id: batchId },
    include: { _count: { select: { orders: true } } },
  });
  if (!existing) {
    return;
  }

  const retention = {
    status: existing.status,
    orderCount: existing._count.orders,
    archivedAt: existing.archivedAt,
  };
  if (!canDeleteProducerBatch(retention)) {
    throw new BatchServiceError(
      existing._count.orders > 0
        ? "Batches with orders cannot be deleted. Archive the batch to hide it from your list."
        : "This batch cannot be deleted. Cancel or archive it instead.",
      422,
    );
  }

  if (isMtoOfferingBatch(existing)) {
    const slices = await tx.batch.findMany({
      where: { sourceOfferingBatchId: batchId },
      include: { _count: { select: { orders: true } } },
    });
    for (const slice of slices) {
      const sliceRetention = {
        status: slice.status,
        orderCount: slice._count.orders,
        archivedAt: slice.archivedAt,
      };
      if (!canDeleteProducerBatch(sliceRetention)) {
        throw new BatchServiceError(
          slices.length === 1
            ? "Cannot delete this listing while a pickup-day batch still has orders or active fulfillment. Cancel or archive that batch first."
            : `Cannot delete this listing while ${slices.length} pickup-day batches still have orders or active fulfillment. Cancel or archive those batches first.`,
          422,
        );
      }
    }
    if (slices.length > 0) {
      await tx.batch.deleteMany({ where: { sourceOfferingBatchId: batchId } });
    }
  }

  await tx.batch.delete({ where: { id: batchId } });
}

export async function deleteProducerBatch(
  producerId: string,
  batchId: string,
): Promise<void> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: { _count: { select: { orders: true } } },
  });
  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  const retention = {
    status: existing.status,
    orderCount: existing._count.orders,
    archivedAt: existing.archivedAt,
  };
  if (!canDeleteProducerBatch(retention)) {
    throw new BatchServiceError(
      existing._count.orders > 0
        ? "Batches with orders cannot be deleted. Archive the batch to hide it from your list."
        : "This batch cannot be deleted. Cancel or archive it instead.",
      422,
    );
  }

  await prisma.$transaction(async (tx) => {
    await deleteProducerBatchInTransaction(tx, batchId);
  });
}

export async function archiveProducerBatch(
  producerId: string,
  batchId: string,
): Promise<SerializedBatch> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: {
      ...batchInclude,
      _count: { select: { orders: true } },
    },
  });
  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  const retention = await resolveProducerBatchRetentionForDetail(prisma, {
    id: existing.id,
    mode: existing.mode,
    sourceOfferingBatchId: existing.sourceOfferingBatchId,
    status: existing.status,
    archivedAt: existing.archivedAt,
    directOrderCount: existing._count.orders,
  });
  if (!retention.canArchive) {
    throw new BatchServiceError(
      existing.archivedAt != null
        ? "This batch is already archived."
        : "This batch cannot be archived yet.",
      422,
    );
  }

  const archivedAt = new Date();
  const batch = await prisma.$transaction(async (tx) => {
    if (isMtoOfferingBatch(existing)) {
      await tx.batch.updateMany({
        where: { sourceOfferingBatchId: batchId },
        data: { archivedAt },
      });
    }
    return tx.batch.update({
      where: { id: batchId },
      data: { archivedAt },
      include: batchInclude,
    });
  });
  return serializeBatch(batch);
}