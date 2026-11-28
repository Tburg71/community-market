import { describe, expect, it } from "vitest";

import { formatPickupHoursSummary } from "@/lib/pickup-location/hours-display";

describe("formatPickupHoursSummary", () => {
  it("formats Saturday morning hours", () => {
    expect(
      formatPickupHoursSummary([
        {
          day_of_week: "saturday",
          start_time: "09:00",
          end_time: "12:00",
        },
      ]),
    ).toBe("Sat 9:00am–12:00pm");
  });
});