import {
  isWithinQuietHours,
  nextQuietHoursEndInstant,
} from "@/lib/sms/member-local-time";

export type QuietHoursConfig = {
  timeZone: string;
  quietStartHour: number;
  quietEndHour: number;
};

export function shouldDeferForQuietHours(
  config: QuietHoursConfig,
  now: Date,
): boolean {
  return isWithinQuietHours({
    timeZone: config.timeZone,
    quietStartHour: config.quietStartHour,
    quietEndHour: config.quietEndHour,
    instant: now,
  });
}

export function scheduledAfterQuietHours(
  config: QuietHoursConfig,
  now: Date,
): Date {
  return nextQuietHoursEndInstant({
    timeZone: config.timeZone,
    quietEndHour: config.quietEndHour,
    instant: now,
  });
}