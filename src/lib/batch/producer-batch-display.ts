import { pickupWindowStart } from "@/lib/member/browse-catalog";

import type { MtoDynamicSchedulableCapacity } from "./mto-dynamic-capacity";
import { isMtoOfferingBatch } from "./mto-slice";
import { timezoneForUsState } from "./state-timezone";

export const MTO_OFFERING_GROUP_ROW_LABEL = "Made to order (listing)";
export const MTO_OFFERING_PICKUP_DETAIL_LABEL =
  "Member picks date at checkout";

type BatchPickupLabelInput = {
  mode: "batch" | "made_to_order";
  sourceOfferingBatchId: string | null;
  effectivePickupWindow: unknown;
};

type ProducerPickupLocationRef = {
  label: string | null;
  city: string;
  streetAddress?: string | null;
};

type BatchGroupRowInput = BatchPickupLabelInput & {
  openAt: string | Date;
  pickupLocation?: ProducerPickupLocationRef | null;
};

export function formatProducerPickupLocationLabel(
  pickupLocation: ProducerPickupLocationRef | null | undefined,
): string | null {
  if (!pickupLocation) return null;
  const label = pickupLocation.label?.trim();
  if (label) return label;
  const street = pickupLocation.streetAddress?.trim();
  if (street) return street;
  const city = pickupLocation.city?.trim();
  return city || null;
}

export function formatProducerBatchPickupInstant(
  effectivePickupWindow: unknown,
  usState: string,
): string | null {
  const start = pickupWindowStart(effectivePickupWindow);
  if (!start) return null;
  const timeZone = timezoneForUsState(usState);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(start);
}

function joinGroupRowLabelSegments(
  ...segments: Array<string | null | undefined>
): string {
  return segments.filter((part): part is string => Boolean(part)).join(" · ");
}

export function formatProducerBatchGroupRowLabel(
  batch: BatchGroupRowInput,
  usState: string,
): string {
  const locationLabel = formatProducerPickupLocationLabel(batch.pickupLocation);

  if (isMtoOfferingBatch(batch)) {
    return joinGroupRowLabelSegments(
      locationLabel,
      MTO_OFFERING_GROUP_ROW_LABEL,
    );
  }
  const formatted = formatProducerBatchPickupInstant(
    batch.effectivePickupWindow,
    usState,
  );
  return joinGroupRowLabelSegments(
    formatted ?? (locationLabel ? null : "—"),
    locationLabel,
  );
}

export function formatProducerBatchPickupDetailLine(
  batch: BatchPickupLabelInput,
  usState: string,
): string {
  if (isMtoOfferingBatch(batch)) {
    return MTO_OFFERING_PICKUP_DETAIL_LABEL;
  }
  const formatted = formatProducerBatchPickupInstant(
    batch.effectivePickupWindow,
    usState,
  );
  return formatted ?? "—";
}

export function sortProducerBatchGroupList<
  T extends BatchGroupRowInput,
>(batches: T[]): T[] {
  return [...batches].sort((a, b) => {
    const aOffering = isMtoOfferingBatch(a) ? 0 : 1;
    const bOffering = isMtoOfferingBatch(b) ? 0 : 1;
    if (aOffering !== bOffering) {
      return aOffering - bOffering;
    }
    const aStart =
      pickupWindowStart(a.effectivePickupWindow)?.getTime() ??
      Number.POSITIVE_INFINITY;
    const bStart =
      pickupWindowStart(b.effectivePickupWindow)?.getTime() ??
      Number.POSITIVE_INFINITY;
    if (aStart !== bStart) {
      return aStart - bStart;
    }
    return (
      new Date(a.openAt as string | Date).getTime() -
      new Date(b.openAt as string | Date).getTime()
    );
  });
}

export function formatProducerMtoOfferingQuantityLine(batch: {
  mode: "batch" | "made_to_order";
  sourceOfferingBatchId: string | null;
  leadTimeDays: number | null;
  maxUnitsPerPickupDay: number | null;
}): string {
  if (!isMtoOfferingBatch(batch)) {
    return "";
  }
  const parts: string[] = [];
  if (batch.leadTimeDays != null) {
    parts.push(
      `Lead time: ${batch.leadTimeDays} day${batch.leadTimeDays === 1 ? "" : "s"}`,
    );
  }
  if (batch.maxUnitsPerPickupDay != null) {
    parts.push(`Max ${batch.maxUnitsPerPickupDay} units per pickup day`);
  }
  return parts.join(" · ");
}

export function formatProducerMtoOfferingAvailableLine(
  batch: {
    mode: "batch" | "made_to_order";
    sourceOfferingBatchId: string | null;
    availableQuantity: number | null;
  },
  dynamic: MtoDynamicSchedulableCapacity | null,
): string {
  if (!isMtoOfferingBatch(batch)) {
    return batch.availableQuantity == null
      ? "Unlimited"
      : String(batch.availableQuantity);
  }

  if (dynamic) {
    if (!dynamic.hasCapacityForQuantity(1)) {
      return "Sold out for new orders";
    }
    if (dynamic.totalRemaining == null) {
      return "Unlimited across pickup days";
    }
    return `${dynamic.totalRemaining} schedulable across pickup days`;
  }

  if (batch.availableQuantity != null && batch.availableQuantity > 0) {
    return String(batch.availableQuantity);
  }
  return "Varies by pickup day";
}