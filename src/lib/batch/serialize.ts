import type { Batch, PickupLocation, Product } from "@prisma/client";

export type SerializedBatch = {
  id: string;
  productId: string;
  creationEventId: string;
  pickupLocationId: string;
  mode: Batch["mode"];
  productionQuantity: number | null;
  availableQuantity: number | null;
  leadTimeDays: number | null;
  maxUnitsPerPickupDay: number | null;
  maxPickupDaysAhead: number | null;
  sourceOfferingBatchId: string | null;
  openAt: string;
  closeAt: string;
  readyAt: string;
  effectivePickupWindow: unknown;
  pickupWindowOverride: unknown;
  paused: boolean;
  notes: string | null;
  status: Batch["status"];
  createdAt: string;
  readyActualAt: string | null;
  pickedUpAt: string | null;
  product?: { id: string; name: string };
  pickupLocation?: {
    id: string;
    label: string | null;
    city: string;
    postalCode: string;
    state: string;
  };
};

export function serializeBatch(
  batch: Batch & {
    product?: Pick<Product, "id" | "name">;
    pickupLocation?: Pick<
      PickupLocation,
      "id" | "label" | "city" | "postalCode" | "state"
    >;
  },
): SerializedBatch {
  return {
    id: batch.id,
    productId: batch.productId,
    creationEventId: batch.creationEventId,
    pickupLocationId: batch.pickupLocationId,
    mode: batch.mode,
    productionQuantity: batch.productionQuantity,
    availableQuantity: batch.availableQuantity,
    leadTimeDays: batch.leadTimeDays,
    maxUnitsPerPickupDay: batch.maxUnitsPerPickupDay,
    maxPickupDaysAhead: batch.maxPickupDaysAhead,
    sourceOfferingBatchId: batch.sourceOfferingBatchId,
    openAt: batch.openAt.toISOString(),
    closeAt: batch.closeAt.toISOString(),
    readyAt: batch.readyAt.toISOString(),
    effectivePickupWindow: batch.effectivePickupWindow,
    pickupWindowOverride: batch.pickupWindowOverride,
    paused: batch.paused,
    notes: batch.notes,
    status: batch.status,
    createdAt: batch.createdAt.toISOString(),
    readyActualAt: batch.readyActualAt?.toISOString() ?? null,
    pickedUpAt: batch.pickedUpAt?.toISOString() ?? null,
    product: batch.product
      ? { id: batch.product.id, name: batch.product.name }
      : undefined,
    pickupLocation: batch.pickupLocation
      ? {
          id: batch.pickupLocation.id,
          label: batch.pickupLocation.label,
          city: batch.pickupLocation.city,
          postalCode: batch.pickupLocation.postalCode,
          state: batch.pickupLocation.state,
        }
      : undefined,
  };
}