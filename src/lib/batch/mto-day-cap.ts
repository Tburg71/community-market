import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { localDateKeyInTimeZone } from "@/lib/sms/member-local-time";

import { timezoneForUsState } from "./state-timezone";

export type MtoCommittedUnitsSource = {
  capRows: Array<{ pickupLocalDate: Date; committedUnits: number }>;
  materializedSlices: Array<{
    effectivePickupWindow: unknown;
    orders: Array<{
      status: string;
      items: Array<{ quantity: number }>;
    }>;
  }>;
  usState: string;
};

/** Sum of line quantities on non-cancelled orders for offering pickup local dates. */
export function aggregateCommittedUnitsFromSlices(
  input: MtoCommittedUnitsSource,
): Map<string, number> {
  const timeZone = timezoneForUsState(input.usState);
  const totals = new Map<string, number>();

  for (const slice of input.materializedSlices) {
    const start = pickupWindowStart(slice.effectivePickupWindow);
    if (!start) continue;
    const dateKey = localDateKeyInTimeZone(timeZone, start);
    let sliceQty = 0;
    for (const order of slice.orders) {
      if (order.status === "cancelled") continue;
      for (const item of order.items) {
        sliceQty += item.quantity;
      }
    }
    if (sliceQty > 0) {
      totals.set(dateKey, (totals.get(dateKey) ?? 0) + sliceQty);
    }
  }

  return totals;
}

export function mergeCommittedUnitsByDate(
  input: MtoCommittedUnitsSource,
): Map<string, number> {
  const merged = aggregateCommittedUnitsFromSlices(input);
  for (const row of input.capRows) {
    const dateKey = row.pickupLocalDate.toISOString().slice(0, 10);
    const fromCaps = row.committedUnits;
    const fromOrders = merged.get(dateKey) ?? 0;
    merged.set(dateKey, Math.max(fromCaps, fromOrders));
  }
  return merged;
}

export function dayCapRemaining(
  maxUnitsPerPickupDay: number | null,
  committedUnits: number,
): number | null {
  if (maxUnitsPerPickupDay == null) {
    return null;
  }
  return Math.max(0, maxUnitsPerPickupDay - committedUnits);
}