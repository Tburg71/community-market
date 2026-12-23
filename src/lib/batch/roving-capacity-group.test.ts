import { describe, expect, it } from "vitest";

import { isRovingMultiBatchBody, parseMultiBatchBody } from "./batch-validation";

describe("parseMultiBatchBody capacity sharing", () => {
  it("accepts roving batch mode with multiple locations", () => {
    const parsed = parseMultiBatchBody({
      productId: "p1",
      mode: "batch",
      capacitySharing: true,
      locationIds: ["loc_a", "loc_b"],
      productionQuantity: 40,
      fromDate: "2026-12-22",
      toDate: "2026-12-28",
      frequency: "daily",
      closePattern: "24h_before",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(isRovingMultiBatchBody(parsed.value)).toBe(true);
    }
  });

  it("accepts roving made-to-order with MTO listing close pattern", () => {
    const parsed = parseMultiBatchBody({
      productId: "p1",
      mode: "made_to_order",
      capacitySharing: true,
      locationIds: ["loc_a", "loc_b"],
      leadTimeDays: 3,
      closePattern: "60d_after_open",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(isRovingMultiBatchBody(parsed.value)).toBe(true);
      expect(parsed.value.mode).toBe("made_to_order");
    }
  });

  it("rejects capacity sharing with a single location", () => {
    const parsed = parseMultiBatchBody({
      productId: "p1",
      mode: "batch",
      capacitySharing: true,
      locationIds: ["loc_a"],
      productionQuantity: 40,
      fromDate: "2026-12-22",
      toDate: "2026-12-28",
      frequency: "daily",
      closePattern: "24h_before",
    });
    expect(parsed.ok).toBe(false);
  });

  it("keeps legacy multi-batch validation when sharing is off", () => {
    const parsed = parseMultiBatchBody({
      productId: "p1",
      pickupLocationId: "loc_a",
      mode: "made_to_order",
      fromDate: "2026-12-22",
      toDate: "2026-12-28",
      frequency: "daily",
      closePattern: "24h_before",
    });
    expect(parsed.ok).toBe(false);
  });
});

describe("buildRovingBatchPreview", () => {
  it("assigns one shared close to all valid preview rows", async () => {
    const { buildRovingBatchPreview } = await import("./roving-capacity-group");
    const body = {
      productId: "p1",
      mode: "batch" as const,
      capacitySharing: true as const,
      locationIds: ["loc_a", "loc_b"],
      productionQuantity: 10,
      fromDate: "2026-12-22",
      toDate: "2026-12-23",
      frequency: "daily" as const,
      closePattern: "24h_before" as const,
    };
    const hours = [
      {
        day_of_week: "tuesday" as const,
        start_time: "09:00",
        end_time: "12:00",
      },
      {
        day_of_week: "wednesday" as const,
        start_time: "09:00",
        end_time: "12:00",
      },
    ];
    const now = new Date("2026-12-20T12:00:00.000Z");
    const built = buildRovingBatchPreview({
      body,
      locations: [
        {
          id: "loc_a",
          label: "North",
          city: "A",
          pickupHours: hours,
          usState: "IL",
        },
        {
          id: "loc_b",
          label: "South",
          city: "B",
          pickupHours: hours,
          usState: "IL",
        },
      ],
      now,
    });
    const validCloses = built.preview
      .filter((r) => r.valid && r.closeAt)
      .map((r) => r.closeAt);
    expect(validCloses.length).toBeGreaterThan(0);
    expect(new Set(validCloses).size).toBe(1);
    expect(built.sharedCloseAt).toBe(validCloses[0]);
  });
});