import type { PickupDayOfWeek, PickupHoursWindow } from "@/lib/pickup-location/types";

const DAY_SHORT: Record<PickupDayOfWeek, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

function formatTime12h(hhmm: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) return hhmm;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = hour >= 12 ? "pm" : "am";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  if (minute === 0) {
    return `${hour12}:00${period}`;
  }
  return `${hour12}:${String(minute).padStart(2, "0")}${period}`;
}

export function formatPickupHoursSummary(
  windows: PickupHoursWindow[],
): string {
  if (windows.length === 0) return "No hours set";
  const ordered = [...windows].sort((a, b) => {
    const dayOrder =
      Object.keys(DAY_SHORT).indexOf(a.day_of_week) -
      Object.keys(DAY_SHORT).indexOf(b.day_of_week);
    if (dayOrder !== 0) return dayOrder;
    return a.start_time.localeCompare(b.start_time);
  });
  return ordered
    .map(
      (w) =>
        `${DAY_SHORT[w.day_of_week]} ${formatTime12h(w.start_time)}–${formatTime12h(w.end_time)}`,
    )
    .join(", ");
}