import type { Batch, PickupLocation } from "@prisma/client";

export type PickupLocationSnapshot = {
  label: string | null;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  effectivePickupWindow: unknown;
  pickupWindowOverride: unknown;
};

export function buildPickupLocationSnapshot(
  location: PickupLocation,
  batch: Pick<Batch, "effectivePickupWindow" | "pickupWindowOverride">,
): PickupLocationSnapshot {
  return {
    label: location.label,
    streetAddress: location.streetAddress,
    city: location.city,
    state: location.state,
    postalCode: location.postalCode,
    effectivePickupWindow: batch.effectivePickupWindow,
    pickupWindowOverride: batch.pickupWindowOverride,
  };
}