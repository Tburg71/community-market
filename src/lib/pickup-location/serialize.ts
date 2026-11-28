import type { PickupLocation } from "@prisma/client";

import { formatPickupHoursSummary } from "@/lib/pickup-location/hours-display";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

export type PickupLocationDto = {
  id: string;
  label: string | null;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  notes: string | null;
  pickupHours: ReturnType<typeof parsePickupHoursJson>;
  pickupHoursSummary: string;
  status: PickupLocation["status"];
  createdAt: string;
  activeProductCount: number;
};

export function serializePickupLocation(
  row: PickupLocation,
  activeProductCount = 0,
): PickupLocationDto {
  const pickupHours = parsePickupHoursJson(row.pickupHours) ?? [];
  return {
    id: row.id,
    label: row.label,
    streetAddress: row.streetAddress,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    notes: row.notes,
    pickupHours,
    pickupHoursSummary: formatPickupHoursSummary(pickupHours),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    activeProductCount,
  };
}