import { describe, expect, it } from "vitest";

import {
  parsePickupLocationBody,
  parsePickupLocationPatch,
} from "@/lib/pickup-location/validation";

const validBody = {
  streetAddress: "123 Main St",
  city: "Springfield",
  state: "IL",
  postalCode: "62704",
  pickupHours: [
    {
      day_of_week: "saturday",
      start_time: "09:00",
      end_time: "12:00",
    },
  ],
};

describe("parsePickupLocationBody", () => {
  it("accepts a valid pickup location", () => {
    const result = parsePickupLocationBody(validBody);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.state).toBe("IL");
      expect(result.value.pickupHours).toHaveLength(1);
    }
  });

  it("rejects invalid ZIP (UC-SC-54)", () => {
    const result = parsePickupLocationBody({
      ...validBody,
      postalCode: "6270",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects invalid state (UC-SC-55)", () => {
    const result = parsePickupLocationBody({
      ...validBody,
      state: "XX",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects missing required address fields (UC-SC-56)", () => {
    const result = parsePickupLocationBody({
      city: "Springfield",
      state: "IL",
      postalCode: "62704",
      pickupHours: validBody.pickupHours,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects end time before start time", () => {
    const result = parsePickupLocationBody({
      ...validBody,
      pickupHours: [
        {
          day_of_week: "saturday",
          start_time: "12:00",
          end_time: "09:00",
        },
      ],
    });
    expect(result.ok).toBe(false);
  });
});

describe("parsePickupLocationPatch", () => {
  it("rejects empty patch bodies", () => {
    const result = parsePickupLocationPatch({});
    expect(result.ok).toBe(false);
  });

  it("allows partial updates", () => {
    const result = parsePickupLocationPatch({ label: "Barn" });
    expect(result.ok).toBe(true);
  });
});