import type { PrismaClient } from "@prisma/client";

import { computeMtoSliceSchedule } from "../../src/lib/batch/mto-slice-schedule";
import { loadMtoEligiblePickupDatesByOfferingId } from "../../src/lib/batch/mto-eligible-pickup-dates-service";
import { parsePickupHoursJson } from "../../src/lib/pickup-location/validation";

/**
 * Pick an eligible pickup local date that can be materialized as a slice at `now`
 * (computeMtoSliceSchedule must not throw close-in-past).
 */
export async function pickMaterializableMtoPickupDate(
  prisma: PrismaClient,
  offeringBatchId: string,
  quantity: number,
  now: Date = new Date(),
): Promise<string> {
  const eligible = await loadMtoEligiblePickupDatesByOfferingId(
    offeringBatchId,
    quantity,
    now,
  );
  if (eligible.kind !== "ok" || eligible.data.eligibleDates.length === 0) {
    throw new Error("Fixture: no eligible pickup dates");
  }

  const offering = await prisma.batch.findUnique({
    where: { id: offeringBatchId },
    include: { pickupLocation: true },
  });
  if (!offering) {
    throw new Error("Fixture: offering not found");
  }

  const pickupHours = parsePickupHoursJson(offering.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    throw new Error("Fixture: pickup location has no hours");
  }

  const candidates = [...eligible.data.eligibleDates].reverse();
  for (const entry of candidates) {
    try {
      computeMtoSliceSchedule({
        pickupLocalDate: entry.date,
        pickupHours,
        usState: offering.pickupLocation.state,
        offeringCloseAt: offering.closeAt,
        now,
      });
      return entry.date;
    } catch {
      // nearest eligible dates may still fail 24h-before close vs wall clock
    }
  }

  throw new Error("Fixture: no materializable pickup date for current time");
}