import type { ProducerDeliveryConfig } from "@prisma/client";

import { normalizeZipList } from "@/lib/delivery-config/validation";

export type DeliveryConfigDto = {
  deliveryAvailableDefault: boolean;
  deliveryRadiusZips: string[] | null;
  deliveryFeeCents: number | null;
};

export function serializeDeliveryConfig(
  row: ProducerDeliveryConfig | null,
): DeliveryConfigDto {
  if (!row) {
    return {
      deliveryAvailableDefault: false,
      deliveryRadiusZips: null,
      deliveryFeeCents: null,
    };
  }
  return {
    deliveryAvailableDefault: row.deliveryAvailableDefault,
    deliveryRadiusZips: normalizeZipList(row.deliveryRadiusZips),
    deliveryFeeCents: row.deliveryFeeCents,
  };
}