import {
  computeBatchSchedule,
  type BatchSchedule,
} from "./batch-schedule";
import type { PickupHoursWindow } from "@/lib/pickup-location/types";
import { BATCH_CLOSE_IN_PAST_MESSAGE } from "./types";

export type MtoSliceScheduleInput = {
  pickupLocalDate: string;
  pickupHours: PickupHoursWindow[];
  usState: string;
  offeringCloseAt: Date;
  openAt?: Date | null;
  now: Date;
};

/** Per-pickup-date schedule for a materialized MTO slice (design §5.3). */
export function computeMtoSliceSchedule(
  input: MtoSliceScheduleInput,
): BatchSchedule {
  const openAt =
    input.openAt ??
    new Date(
      Math.max(input.now.getTime() + 60 * 1000, input.now.getTime() + 1),
    );

  const base = computeBatchSchedule({
    pickupDate: input.pickupLocalDate,
    pickupHours: input.pickupHours,
    usState: input.usState,
    closePattern: "24h_before",
    openAt,
    now: input.now,
  });

  const closeAt = new Date(
    Math.min(base.closeAt.getTime(), input.offeringCloseAt.getTime()),
  );

  if (!(closeAt > input.now)) {
    throw new Error(BATCH_CLOSE_IN_PAST_MESSAGE);
  }
  if (!(closeAt > base.openAt)) {
    throw new Error("Close time must be after open time");
  }

  return {
    ...base,
    closeAt,
  };
}