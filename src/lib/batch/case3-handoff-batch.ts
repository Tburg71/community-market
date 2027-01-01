import type { Batch, PickupLocation, Prisma } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import { computeMtoSliceSchedule } from "./mto-slice-schedule";
import { pickupLocalDateFromWindowStart } from "./mto-eligible-pickup-dates";

export async function findCase3HandoffBatchIdForLocalDate(
  tx: Prisma.TransactionClient,
  creationEventId: string,
  pickupLocationId: string,
  pickupLocalDate: string,
  usState: string,
): Promise<string | null> {
  const rows = await tx.batch.findMany({
    where: {
      creationEventId,
      pickupLocationId,
      mode: "batch",
      sourceOfferingBatchId: null,
    },
    select: { id: true, effectivePickupWindow: true },
  });

  for (const row of rows) {
    const start = pickupWindowStart(row.effectivePickupWindow);
    if (!start) continue;
    if (pickupLocalDateFromWindowStart(start, usState) === pickupLocalDate) {
      return row.id;
    }
  }
  return null;
}

export async function findOrCreateCase3HandoffBatch(
  tx: Prisma.TransactionClient,
  anchor: Batch & { pickupLocation: PickupLocation },
  listingCloseAt: Date,
  pickupLocalDate: string,
  now: Date,
): Promise<string> {
  const usState = anchor.pickupLocation.state;
  const existing = await findCase3HandoffBatchIdForLocalDate(
    tx,
    anchor.creationEventId,
    anchor.pickupLocationId,
    pickupLocalDate,
    usState,
  );
  if (existing) {
    return existing;
  }

  const pickupHours = parsePickupHoursJson(anchor.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    throw new Error("Pickup location has no hours");
  }

  const schedule = computeMtoSliceSchedule({
    pickupLocalDate,
    pickupHours,
    usState,
    offeringCloseAt: listingCloseAt,
    openAt: anchor.openAt,
    now,
  });

  const created = await tx.batch.create({
    data: {
      productId: anchor.productId,
      creationEventId: anchor.creationEventId,
      pickupLocationId: anchor.pickupLocationId,
      mode: "batch",
      productionQuantity: null,
      availableQuantity: null,
      leadTimeDays: null,
      maxUnitsPerPickupDay: null,
      maxPickupDaysAhead: null,
      sourceOfferingBatchId: null,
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