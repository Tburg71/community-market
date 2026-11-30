import { describe, expect, it } from "vitest";

import {
  parseDeliveryConfigPatch,
  parseZipTagInput,
} from "@/lib/delivery-config/validation";

describe("delivery config validation", () => {
  it("rejects invalid ZIPs in patch", () => {
    const result = parseDeliveryConfigPatch({
      deliveryRadiusZips: ["6270", "abcde"],
    });
    expect(result.ok).toBe(false);
  });

  it("deduplicates and sorts ZIPs", () => {
    const result = parseDeliveryConfigPatch({
      deliveryRadiusZips: ["62705", "62704", "62705"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.deliveryRadiusZips).toEqual(["62704", "62705"]);
    }
  });

  it("accepts null fee for free delivery", () => {
    const result = parseDeliveryConfigPatch({
      deliveryFeeCents: null,
    });
    expect(result.ok).toBe(true);
  });

  it("parses zip tag tokens", () => {
    expect(parseZipTagInput("62704,")).toBe("62704");
    expect(parseZipTagInput("12")).toBe(null);
    expect(parseZipTagInput("")).toBe(null);
    expect(parseZipTagInput("   ")).toBe(null);
  });
});