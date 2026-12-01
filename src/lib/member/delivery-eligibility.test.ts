import { describe, expect, it } from "vitest";

import {
  browseDeliveryLabel,
  evaluateDeliveryEligibilityWithFee,
  productDetailDeliveryLines,
} from "@/lib/member/delivery-eligibility";

const zips = ["62704", "62701"];

describe("evaluateDeliveryEligibilityWithFee", () => {
  it("marks product without delivery as pickup only", () => {
    expect(
      evaluateDeliveryEligibilityWithFee(
        { deliveryAvailable: false, deliveryRadiusZips: zips, deliveryFeeCents: 500 },
        "62704",
      ).kind,
    ).toBe("pickup_only_product");
  });

  it("requires member ZIP when delivery is enabled", () => {
    expect(
      evaluateDeliveryEligibilityWithFee(
        { deliveryAvailable: true, deliveryRadiusZips: zips, deliveryFeeCents: 0 },
        null,
      ).kind,
    ).toBe("member_zip_missing");
  });

  it("rejects ZIP outside radius", () => {
    const result = evaluateDeliveryEligibilityWithFee(
      { deliveryAvailable: true, deliveryRadiusZips: zips, deliveryFeeCents: 0 },
      "90210",
    );
    expect(result.kind).toBe("zip_not_eligible");
  });

  it("accepts ZIP in radius with fee", () => {
    const result = evaluateDeliveryEligibilityWithFee(
      { deliveryAvailable: true, deliveryRadiusZips: zips, deliveryFeeCents: 500 },
      "62704",
    );
    expect(result).toMatchObject({ kind: "eligible", feeCents: 500 });
  });
});

describe("browseDeliveryLabel", () => {
  it("shows delivery fee on card when eligible", () => {
    const label = browseDeliveryLabel(
      { deliveryAvailable: true, deliveryRadiusZips: zips, deliveryFeeCents: 800 },
      "62704",
    );
    expect(label.shortLabel).toContain("$8.00");
  });
});

describe("productDetailDeliveryLines", () => {
  it("prompts for ZIP when missing", () => {
    const lines = productDetailDeliveryLines(
      { deliveryAvailable: true, deliveryRadiusZips: zips, deliveryFeeCents: 0 },
      null,
    );
    expect(lines.primary).toContain("Set your ZIP");
    expect(lines.showUpdateZip).toBe(true);
  });
});