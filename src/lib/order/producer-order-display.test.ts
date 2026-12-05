import { describe, expect, it } from "vitest";

import {
  assignPickupBuckets,
  buyerFirstName,
  bucketLabel,
  showMarkReadyBeforePickupHint,
} from "./producer-order-display";

describe("buyerFirstName", () => {
  it("returns first token of display name", () => {
    expect(buyerFirstName("Alice Smith")).toBe("Alice");
    expect(buyerFirstName("  Bob  ")).toBe("Bob");
  });
});

describe("assignPickupBuckets", () => {
  it("labels today, next chronologic future day, later, and past", () => {
    const today = "2026-12-05";
    const buckets = assignPickupBuckets(
      ["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-10"],
      today,
    );
    expect(buckets.get("2026-12-04")).toBe("past");
    expect(buckets.get("2026-12-05")).toBe("today");
    expect(buckets.get("2026-12-06")).toBe("next");
    expect(buckets.get("2026-12-10")).toBe("later");
  });
});

describe("bucketLabel", () => {
  it("matches P13 copy", () => {
    expect(bucketLabel("today")).toBe("Today (pickup)");
    expect(bucketLabel("next")).toBe("Next");
  });
});

describe("showMarkReadyBeforePickupHint", () => {
  it("is true only for ordered orders that cannot be marked picked up", () => {
    expect(showMarkReadyBeforePickupHint("ordered", false)).toBe(true);
    expect(showMarkReadyBeforePickupHint("ordered", true)).toBe(false);
    expect(showMarkReadyBeforePickupHint("ready", true)).toBe(false);
    expect(showMarkReadyBeforePickupHint("cancelled", false)).toBe(false);
  });
});