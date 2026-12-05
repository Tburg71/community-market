import type { OrderStatus } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { timezoneForUsState } from "@/lib/batch/state-timezone";

import type { OrderTimelineEvent } from "./order-detail-types";
import type { ProducerOrderListGroupDto } from "./producer-order-types";

export function buyerFirstName(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return "Member";
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

export function calendarDayInTimezone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export type PickupDateBucket = ProducerOrderListGroupDto["bucket"];

export function bucketLabel(bucket: PickupDateBucket): string {
  switch (bucket) {
    case "today":
      return "Today (pickup)";
    case "next":
      return "Next";
    case "later":
      return "Later";
    case "past":
      return "Past";
    default:
      return "No pickup date";
  }
}

export function assignPickupBuckets(
  pickupDays: string[],
  todayDay: string,
): Map<string, PickupDateBucket> {
  const uniqueFuture = [...new Set(pickupDays)]
    .filter((day) => day > todayDay)
    .sort();
  const nextDay = uniqueFuture[0] ?? null;

  const map = new Map<string, PickupDateBucket>();
  for (const day of pickupDays) {
    if (day < todayDay) {
      map.set(day, "past");
    } else if (day === todayDay) {
      map.set(day, "today");
    } else if (nextDay && day === nextDay) {
      map.set(day, "next");
    } else if (day > todayDay) {
      map.set(day, "later");
    } else {
      map.set(day, "unknown");
    }
  }
  return map;
}

const BUCKET_SORT: Record<PickupDateBucket, number> = {
  today: 0,
  next: 1,
  later: 2,
  unknown: 3,
  past: 4,
};

export function sortGroupsByBucket(
  groups: ProducerOrderListGroupDto[],
): ProducerOrderListGroupDto[] {
  return [...groups].sort(
    (a, b) => BUCKET_SORT[a.bucket] - BUCKET_SORT[b.bucket],
  );
}

export function pickupStateFromSnapshot(
  snapshot: unknown,
  fallbackState: string | undefined,
): string {
  if (
    typeof snapshot === "object" &&
    snapshot !== null &&
    "state" in snapshot &&
    typeof (snapshot as { state?: string }).state === "string"
  ) {
    return (snapshot as { state: string }).state;
  }
  return fallbackState ?? "IL";
}

export function resolvePickupStartForOrder(input: {
  pickupLocationSnapshot: unknown;
  batchEffectivePickupWindow: unknown;
}): Date | null {
  const snapshot = input.pickupLocationSnapshot as {
    effectivePickupWindow?: unknown;
  } | null;
  const windowSource =
    snapshot?.effectivePickupWindow ?? input.batchEffectivePickupWindow;
  return pickupWindowStart(windowSource);
}

export function resolveProducerTimezone(input: {
  pickupLocationSnapshot: unknown;
  pickupLocationState: string | undefined;
}): string {
  const state = pickupStateFromSnapshot(
    input.pickupLocationSnapshot,
    input.pickupLocationState,
  );
  return timezoneForUsState(state);
}

export function buildProducerOrderTimeline(input: {
  status: import("@prisma/client").OrderStatus;
  requestedAt: string;
  readyAt: string | null;
  pickedUpAt: string | null;
  pickedUpSource: import("@prisma/client").PickedUpSource | null;
}): OrderTimelineEvent[] {
  const events: OrderTimelineEvent[] = [
    { key: "placed", label: "Order placed", at: input.requestedAt },
  ];

  if (input.status === "cancelled") {
    events.push({ key: "cancelled", label: "Order cancelled", at: null });
    return events;
  }

  if (input.readyAt) {
    events.push({
      key: "ready",
      label: "Marked ready",
      at: input.readyAt,
    });
  }

  if (input.pickedUpAt) {
    const label =
      input.pickedUpSource === "buyer"
        ? "Buyer confirmed receipt"
        : input.pickedUpSource === "auto"
          ? "Auto-confirmed"
          : "Marked picked up";
    events.push({
      key: "picked_up",
      label,
      at: input.pickedUpAt,
    });
  }

  return events;
}

/** UC-SC-15: producer must mark the batch ready before picking up an ordered line. */
export function showMarkReadyBeforePickupHint(
  status: OrderStatus,
  canMarkPickedUp: boolean,
): boolean {
  return status === "ordered" && !canMarkPickedUp;
}