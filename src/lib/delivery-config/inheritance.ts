import type { Product } from "@prisma/client";

import type { DeliveryConfigDto } from "@/lib/delivery-config/serialize";
import { normalizeZipList } from "@/lib/delivery-config/validation";

/** Product still follows producer defaults (§5.11); ZIP/fee resolve at read time when override null. */
export function productInheritsProducerDeliveryDefaults(
  product: Pick<
    Product,
    | "deliveryAvailable"
    | "deliveryRadiusZipsOverride"
    | "deliveryFeeCentsOverride"
  >,
  previousAvailabilityDefault: boolean,
): boolean {
  if (product.deliveryRadiusZipsOverride !== null) return false;
  if (product.deliveryFeeCentsOverride !== null) return false;
  return product.deliveryAvailable === previousAvailabilityDefault;
}

export type EffectiveProductDelivery = {
  deliveryAvailable: boolean;
  deliveryRadiusZips: string[] | null;
  deliveryFeeCents: number | null;
};

export function resolveEffectiveProductDelivery(
  product: Pick<
    Product,
    | "deliveryAvailable"
    | "deliveryRadiusZipsOverride"
    | "deliveryFeeCentsOverride"
  >,
  producer: DeliveryConfigDto,
): EffectiveProductDelivery {
  const zipOverride = normalizeZipList(product.deliveryRadiusZipsOverride);
  return {
    deliveryAvailable: product.deliveryAvailable,
    deliveryRadiusZips: zipOverride ?? producer.deliveryRadiusZips,
    deliveryFeeCents:
      product.deliveryFeeCentsOverride ?? producer.deliveryFeeCents,
  };
}

export type CreateProductDeliveryDefaults = {
  deliveryAvailable: boolean;
  deliveryRadiusZipsOverride: null;
  deliveryFeeCentsOverride: null;
};

export function deliveryDefaultsForNewProduct(
  config: DeliveryConfigDto,
): CreateProductDeliveryDefaults {
  return {
    deliveryAvailable: config.deliveryAvailableDefault,
    deliveryRadiusZipsOverride: null,
    deliveryFeeCentsOverride: null,
  };
}