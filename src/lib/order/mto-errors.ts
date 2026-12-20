import {
  MTO_DISABLED_BEYOND_HORIZON,
  MTO_DISABLED_DAY_CAP_FULL,
} from "@/lib/batch/mto-eligible-pickup-dates";

export const MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE =
  "mto_pickup_day_capacity_exceeded";
export const MTO_PICKUP_DATE_BEYOND_HORIZON_CODE =
  "mto_pickup_date_beyond_horizon";
export const MTO_PICKUP_DATE_INELIGIBLE_CODE = "mto_pickup_date_ineligible";
export const MTO_OFFERING_NOT_ACCEPTING_CODE = "mto_offering_not_accepting";
export const MTO_PICKUP_LOCAL_DATE_REQUIRED_CODE =
  "mto_pickup_local_date_required";

export const MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE =
  "That pickup day is full. Choose another date.";
export const MTO_PICKUP_DATE_BEYOND_HORIZON_MESSAGE =
  "That pickup date is too far out. Choose an earlier date.";
export const MTO_PICKUP_DATE_INELIGIBLE_MESSAGE =
  "That pickup date is not available. Choose another date.";
export const MTO_PICKUP_LOCAL_DATE_REQUIRED_MESSAGE =
  "Pick a pickup date to place this order.";

export function mtoPickupDateErrorFromDisabledReason(reason: string): {
  message: string;
  code: string;
} {
  if (reason === MTO_DISABLED_DAY_CAP_FULL) {
    return {
      message: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE,
      code: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
    };
  }
  if (reason === MTO_DISABLED_BEYOND_HORIZON) {
    return {
      message: MTO_PICKUP_DATE_BEYOND_HORIZON_MESSAGE,
      code: MTO_PICKUP_DATE_BEYOND_HORIZON_CODE,
    };
  }
  return {
    message: MTO_PICKUP_DATE_INELIGIBLE_MESSAGE,
    code: MTO_PICKUP_DATE_INELIGIBLE_CODE,
  };
}