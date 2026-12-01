import type { EffectiveProductDelivery } from "@/lib/delivery-config/inheritance";

export type DeliveryEligibility =
  | { kind: "pickup_only_product" }
  | { kind: "member_zip_missing" }
  | { kind: "zip_not_eligible"; memberZip: string }
  | { kind: "eligible"; memberZip: string; feeCents: number | null };

export function evaluateDeliveryEligibility(
  effective: Pick<EffectiveProductDelivery, "deliveryAvailable" | "deliveryRadiusZips">,
  memberPostalCode: string | null | undefined,
): DeliveryEligibility {
  if (!effective.deliveryAvailable) {
    return { kind: "pickup_only_product" };
  }
  if (!memberPostalCode?.trim()) {
    return { kind: "member_zip_missing" };
  }
  const zips = effective.deliveryRadiusZips;
  if (!zips?.length || !zips.includes(memberPostalCode)) {
    return { kind: "zip_not_eligible", memberZip: memberPostalCode };
  }
  return {
    kind: "eligible",
    memberZip: memberPostalCode,
    feeCents: null,
  };
}

export function evaluateDeliveryEligibilityWithFee(
  effective: EffectiveProductDelivery,
  memberPostalCode: string | null | undefined,
): DeliveryEligibility {
  const base = evaluateDeliveryEligibility(effective, memberPostalCode);
  if (base.kind === "eligible") {
    return { ...base, feeCents: effective.deliveryFeeCents };
  }
  return base;
}

export type BrowseDeliveryLabel = {
  shortLabel: string;
  detailLine: string;
};

function formatFee(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || cents === 0) {
    return "Free";
  }
  return `$${(cents / 100).toFixed(2)}`;
}

export function browseDeliveryLabel(
  effective: EffectiveProductDelivery,
  memberPostalCode: string | null | undefined,
): BrowseDeliveryLabel {
  const eligibility = evaluateDeliveryEligibilityWithFee(
    effective,
    memberPostalCode,
  );
  switch (eligibility.kind) {
    case "pickup_only_product":
      return { shortLabel: "Pickup only", detailLine: "Pickup only" };
    case "member_zip_missing":
      return {
        shortLabel: "Delivery may be available",
        detailLine: "Set your ZIP in settings to check delivery.",
      };
    case "zip_not_eligible":
      return {
        shortLabel: "Pickup only",
        detailLine: `Pickup only — no delivery to your ZIP ${eligibility.memberZip}.`,
      };
    case "eligible":
      return {
        shortLabel: `Delivery available — ${formatFee(eligibility.feeCents)}`,
        detailLine: `Delivery available — ${formatFee(eligibility.feeCents)} to ZIP ${eligibility.memberZip}.`,
      };
  }
}

export function productDetailDeliveryLines(
  effective: EffectiveProductDelivery,
  memberPostalCode: string | null | undefined,
): {
  primary: string;
  showUpdateZip: boolean;
} {
  const eligibility = evaluateDeliveryEligibilityWithFee(
    effective,
    memberPostalCode,
  );
  switch (eligibility.kind) {
    case "pickup_only_product":
      return {
        primary: "Pickup only — delivery not offered for this product.",
        showUpdateZip: false,
      };
    case "member_zip_missing":
      return {
        primary: "Set your ZIP in settings to check delivery.",
        showUpdateZip: true,
      };
    case "zip_not_eligible":
      return {
        primary: `✗ Pickup only — no delivery to your ZIP ${eligibility.memberZip}.`,
        showUpdateZip: true,
      };
    case "eligible":
      return {
        primary: `✓ Delivery available — ${formatFee(eligibility.feeCents)}`,
        showUpdateZip: true,
      };
  }
}