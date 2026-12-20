import type { BatchStatus } from "@prisma/client";

import type { PickupHoursWindow } from "@/lib/pickup-location/types";

import {
  computeBatchSchedule,
  resolveBatchStatusAtCreation,
  zonedDateTimeToUtc,
} from "./batch-schedule";
import type { PickupDerivedClosePattern } from "./types";

export type WizardBatchScheduleInput = {
  pickupDate: string;
  pickupHours: PickupHoursWindow[];
  usState: string;
  closePattern: Exclude<PickupDerivedClosePattern, "explicit">;
  now: Date;
};

export type WizardBatchSchedule = {
  openAt: Date;
  closeAt: Date;
  readyAt: Date;
  effectivePickupWindow: {
    start_ts: string;
    end_ts: string;
    day_of_week: string;
  };
  status: BatchStatus;
};

export { resolveBatchStatusAtCreation, zonedDateTimeToUtc };

export function computeWizardBatchSchedule(
  input: WizardBatchScheduleInput,
): WizardBatchSchedule {
  const schedule = computeBatchSchedule({
    ...input,
    closePattern: input.closePattern,
  });
  return {
    openAt: schedule.openAt,
    closeAt: schedule.closeAt,
    readyAt: schedule.readyAt,
    effectivePickupWindow: schedule.effectivePickupWindow,
    status: schedule.status,
  };
}