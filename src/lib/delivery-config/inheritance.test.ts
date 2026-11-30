import { describe, expect, it } from "vitest";

import {
  productInheritsProducerDeliveryDefaults,
  resolveEffectiveProductDelivery,
} from "@/lib/delivery-config/inheritance";
import type { DeliveryConfigDto } from "@/lib/delivery-config/serialize";

const producer: DeliveryConfigDto = {
  deliveryAvailableDefault: true,
  deliveryRadiusZips: ["62704", "62705"],
  deliveryFeeCents: 500,
};

describe("delivery inheritance", () => {
  it("detects inheriting products by null overrides and availability match", () => {
    expect(
      productInheritsProducerDeliveryDefaults(
        {
          deliveryAvailable: true,
          deliveryRadiusZipsOverride: null,
          deliveryFeeCentsOverride: null,
        },
        true,
      ),
    ).toBe(true);

    expect(
      productInheritsProducerDeliveryDefaults(
        {
          deliveryAvailable: true,
          deliveryRadiusZipsOverride: ["62701"],
          deliveryFeeCentsOverride: null,
        },
        true,
      ),
    ).toBe(false);
  });

  it("treats customized availability as an override", () => {
    expect(
      productInheritsProducerDeliveryDefaults(
        {
          deliveryAvailable: false,
          deliveryRadiusZipsOverride: null,
          deliveryFeeCentsOverride: null,
        },
        true,
      ),
    ).toBe(false);
  });

  it("resolves effective zips and fee from producer defaults", () => {
    const effective = resolveEffectiveProductDelivery(
      {
        deliveryAvailable: true,
        deliveryRadiusZipsOverride: null,
        deliveryFeeCentsOverride: null,
      },
      producer,
    );
    expect(effective.deliveryRadiusZips).toEqual(["62704", "62705"]);
    expect(effective.deliveryFeeCents).toBe(500);
  });

  it("uses product overrides when set", () => {
    const effective = resolveEffectiveProductDelivery(
      {
        deliveryAvailable: true,
        deliveryRadiusZipsOverride: ["62701"],
        deliveryFeeCentsOverride: 800,
      },
      producer,
    );
    expect(effective.deliveryRadiusZips).toEqual(["62701"]);
    expect(effective.deliveryFeeCents).toBe(800);
  });
});