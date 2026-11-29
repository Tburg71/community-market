export const PICKUP_DAYS_OF_WEEK = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type PickupDayOfWeek = (typeof PICKUP_DAYS_OF_WEEK)[number];

export type PickupHoursWindow = {
  day_of_week: PickupDayOfWeek;
  start_time: string;
  end_time: string;
};