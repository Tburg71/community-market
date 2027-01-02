import { describe, expect, it } from "vitest";

import {
  MTO_LEAD_TIME_REQUIRED_MESSAGE,
  MTO_PICKUP_DATE_FORBIDDEN_MESSAGE,
} from "./types";
import { parseBatchCreateBody, parseWizardBatchBody } from "./batch-validation";

describe("parseBatchCreateBody — MTO offering (UC-P-05 A5–A7)", () => {
  const mtoBase = {
    productId: "p1",
    pickupLocationId: "l1",
    mode: "made_to_order" as const,
    leadTimeDays: 3,
    closePattern: "60d_after_open" as const,
  };

  it("rejects pickupDate on MTO offering (A5)", () => {
    const result = parseBatchCreateBody({
      ...mtoBase,
      pickupDate: "2026-12-25",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.fieldErrors?.pickupDate).toContain(
        MTO_PICKUP_DATE_FORBIDDEN_MESSAGE,
      );
    }
  });

  it("requires lead_time_days (A6)", () => {
    const result = parseBatchCreateBody({
      ...mtoBase,
      leadTimeDays: undefined,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.fieldErrors?.leadTimeDays).toContain(
        MTO_LEAD_TIME_REQUIRED_MESSAGE,
      );
    }
  });

  it("rejects pickup-derived close pattern on MTO", () => {
    const result = parseBatchCreateBody({
      ...mtoBase,
      closePattern: "24h_before",
    });
    expect(result.ok).toBe(false);
  });

  it("accepts valid MTO offering body", () => {
    const result = parseBatchCreateBody(mtoBase);
    expect(result.ok).toBe(true);
  });

  it("requires pickupDate for batch mode (regression)", () => {
    const result = parseBatchCreateBody({
      productId: "p1",
      pickupLocationId: "l1",
      mode: "batch",
      productionQuantity: 5,
      closePattern: "24h_before",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.fieldErrors?.pickupDate?.[0]).toMatch(/required/i);
    }
  });

  it("accepts batch mode with pickup date", () => {
    const result = parseBatchCreateBody({
      productId: "p1",
      pickupLocationId: "l1",
      mode: "batch",
      productionQuantity: 5,
      pickupDate: "2026-12-25",
      closePattern: "24h_before",
    });
    expect(result.ok).toBe(true);
  });

  it("accepts Case 3 ready-now with listing close pattern and no pickup date", () => {
    const result = parseBatchCreateBody({
      productId: "p1",
      pickupLocationId: "l1",
      mode: "batch",
      productionQuantity: 10,
      memberPicksHandoffDate: true,
      closePattern: "60d_after_open",
    });
    expect(result.ok).toBe(true);
  });

  it("validates max_units_per_pickup_day > 0 when set", () => {
    const result = parseBatchCreateBody({
      ...mtoBase,
      maxUnitsPerPickupDay: 0,
    });
    expect(result.ok).toBe(false);
  });
});

describe("parseWizardBatchBody", () => {
  it("requires lead time for wizard MTO", () => {
    const result = parseWizardBatchBody({
      productId: "p1",
      pickupLocationId: "l1",
      mode: "made_to_order",
      closePattern: "60d_after_open",
    });
    expect(result.ok).toBe(false);
  });
});