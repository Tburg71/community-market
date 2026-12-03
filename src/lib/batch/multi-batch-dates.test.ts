import { describe, expect, it } from "vitest";

import { expandMultiBatchPickupDates } from "./multi-batch-dates";

describe("expandMultiBatchPickupDates", () => {
  it("includes every day for daily frequency", () => {
    const dates = expandMultiBatchPickupDates({
      fromDate: "2026-12-03",
      toDate: "2026-12-09",
      frequency: "daily",
      usState: "IL",
    });
    expect(dates).toEqual([
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
    ]);
  });

  it("filters to weekdays in producer timezone", () => {
    const dates = expandMultiBatchPickupDates({
      fromDate: "2026-12-07",
      toDate: "2026-12-13",
      frequency: "weekdays",
      usState: "IL",
    });
    expect(dates).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
    ]);
  });

  it("honors specific days list", () => {
    const dates = expandMultiBatchPickupDates({
      fromDate: "2026-12-07",
      toDate: "2026-12-13",
      frequency: "specific_days",
      specificDays: ["saturday", "sunday"],
      usState: "IL",
    });
    expect(dates).toEqual(["2026-12-12", "2026-12-13"]);
  });
});