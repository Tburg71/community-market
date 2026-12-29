import type { Batch, PickupLocation, Prisma } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import { pickupLocalDateFromWindowStart } from "./mto-eligible-pickup-dates";
import { computeMtoSliceSchedule } from "./mto-slice-schedule";

export function isMtoOfferingBatch(batch: Pick<Batch, "mode" | "sourceOfferingBatchId">): boolean {
  return batch.mode === "made_to_order" && batch.sourceOfferingBatchId == null;
}

export async function findMtoSliceBatchIdForLocalDate(
  tx: Prisma.TransactionClient,
  offeringBatchId: string,
  pickupLocalDate: string,
  usState: string,
): Promise<string | null> {
  const slices = await tx.batch.findMany({
    where: { sourceOfferingBatchId: offeringBatchId },
    select: { id: true, effectivePickupWindow: true },
  });

  for (const slice of slices) {
    const start = pickupWindowStart(slice.effectivePickupWindow);
    if (!start) continue;
    if (pickupLocalDateFromWindowStart(start, usState) === pickupLocalDate) {
      return slice.id;
    }
  }
  return null;
}

export async function findOrCreateMtoSliceBatch(
  tx: Prisma.TransactionClient,
  offering: Batch & { pickupLocation: PickupLocation },
  pickupLocalDate: string,
  now: Date,
): Promise<string> {
  const usState = offering.pickupLocation.state;
  const existing = await findMtoSliceBatchIdForLocalDate(
    tx,
    offering.id,
    pickupLocalDate,
    usState,
  );
  if (existing) {
    return existing;
  }

  const pickupHours = parsePickupHoursJson(offering.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    throw new Error("Pickup location has no hours");
  }

  const schedule = computeMtoSliceSchedule({
    pickupLocalDate,
    pickupHours,
    usState,
    offeringCloseAt: offering.closeAt,
    openAt: now,
    now,
  });

  const created = await tx.batch.create({
    data: {
      productId: offering.productId,
      creationEventId: offering.creationEventId,
      pickupLocationId: offering.pickupLocationId,
      mode: "made_to_order",
      productionQuantity: null,
      availableQuantity: null,
      leadTimeDays: null,
      maxUnitsPerPickupDay: null,
      maxPickupDaysAhead: null,
      sourceOfferingBatchId: offering.id,
      openAt: schedule.openAt,
      closeAt: schedule.closeAt,
      readyAt: schedule.readyAt,
      effectivePickupWindow:
        schedule.effectivePickupWindow as Prisma.InputJsonValue,
      pickupWindowOverride: schedule.pickupWindowOverride
        ? (schedule.pickupWindowOverride as Prisma.InputJsonValue)
        : undefined,
      paused: false,
      status: schedule.status,
    },
    select: { id: true },
  });

  return created.id;
}