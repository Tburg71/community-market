import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import { computeBatchSchedule } from "./batch-schedule";
import type { BatchCreateBody, BatchPatchBody } from "./batch-validation";
import { serializeBatch, type SerializedBatch } from "./serialize";
import {
  BATCH_MODE_IMMUTABLE_MESSAGE,
  BATCH_CLOSE_IN_PAST_MESSAGE,
  BATCH_PICKUP_IN_PAST_MESSAGE,
} from "./types";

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
  if (mode === "batch") {
    return productionQuantity ?? null;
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

export async function createBatch(
  producerId: string,
  body: BatchCreateBody,
): Promise<SerializedBatch> {
  const [product, location] = await Promise.all([
    prisma.product.findFirst({
      where: { id: body.productId, producerId, status: "active" },
    }),
    prisma.pickupLocation.findFirst({
      where: {
        id: body.pickupLocationId,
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

  const now = new Date();
  let schedule;
  try {
    schedule = computeBatchSchedule({
      pickupDate: body.pickupDate,
      pickupHours,
      usState: location.state,
      closePattern: body.closePattern,
      explicitCloseAt: body.closeAt ? new Date(body.closeAt) : null,
      pickupWindowOverride: body.pickupWindowOverride ?? null,
      openAt: body.openAt ? new Date(body.openAt) : null,
      now,
    });
  } catch (error) {
    mapScheduleError(error);
  }

  const availableQuantity = initialAvailableQuantity(
    body.mode,
    body.productionQuantity,
  );

  const batch = await prisma.batch.create({
    data: {
      productId: product.id,
      creationEventId: randomUUID(),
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
      pickupWindowOverride: schedule.pickupWindowOverride
        ? (schedule.pickupWindowOverride as Prisma.InputJsonValue)
        : undefined,
      status: schedule.status,
      notes: body.notes ?? null,
    },
    include: {
      product: { select: { id: true, name: true } },
      pickupLocation: {
        select: { id: true, label: true, city: true, postalCode: true },
      },
    },
  });

  return serializeBatch(batch);
}

export async function createWizardBatch(
  producerId: string,
  body: Pick<
    BatchCreateBody,
  "productId" | "pickupLocationId" | "mode" | "productionQuantity" | "pickupDate" | "closePattern"
  >,
): Promise<SerializedBatch> {
  return createBatch(producerId, {
    ...body,
    closePattern: body.closePattern,
    closeAt: null,
    pickupWindowOverride: null,
    openAt: null,
    notes: null,
  });
}

const batchInclude = {
  product: { select: { id: true, name: true } },
  pickupLocation: {
    select: { id: true, label: true, city: true, postalCode: true },
  },
} as const;

export async function listProducerBatches(
  producerId: string,
): Promise<SerializedBatch[]> {
  const batches = await prisma.batch.findMany({
    where: { product: { producerId } },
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
    } else {
      data.productionQuantity = body.productionQuantity;
      data.availableQuantity = body.productionQuantity;
    }
  }

  const batch = await prisma.batch.update({
    where: { id: batchId },
    data,
    include: batchInclude,
  });

  return serializeBatch(batch);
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

  if (existing.status !== "scheduled") {
    throw new BatchServiceError(
      "Only scheduled batches with no activity can be deleted. Use cancel instead.",
      422,
    );
  }
  if (existing._count.orders > 0) {
    throw new BatchServiceError(
      "Remove orders before deleting this batch.",
      422,
    );
  }

  await prisma.batch.delete({ where: { id: batchId } });
}