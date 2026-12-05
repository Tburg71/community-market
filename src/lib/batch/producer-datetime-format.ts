import { timezoneForUsState } from "./state-timezone";

/** Producer-facing batch timestamps in the pickup location's timezone. */
export function formatProducerBatchWhen(
  date: Date | null,
  usState: string,
): string {
  if (!date) return "—";
  const timeZone = timezoneForUsState(usState);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}