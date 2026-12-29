import { describe, expect, it } from "vitest";

import {
  localHourInTimeZone,
  localDateKeyInTimeZone,
} from "@/lib/sms/member-local-time";
import {
  shouldDeferForQuietHours,
  scheduledAfterQuietHours,
} from "@/lib/sms/quiet-hours";

describe("quiet hours (America/Chicago)", () => {
  const config = {
    timeZone: "America/Chicago",
    quietStartHour: 21,
    quietEndHour: 8,
  };

  it("defers at 10pm local", () => {
    const instant = new Date("2026-12-10T04:00:00.000Z");
    expect(localHourInTimeZone(config.timeZone, instant)).toBe(22);
    expect(shouldDeferForQuietHours(config, instant)).toBe(true);
  });

  it("allows send at 10am local", () => {
    const instant = new Date("2026-12-10T16:00:00.000Z");
    expect(localHourInTimeZone(config.timeZone, instant)).toBe(10);
    expect(shouldDeferForQuietHours(config, instant)).toBe(false);
  });

  it("schedules after quiet period at 8am local", () => {
    const instant = new Date("2026-12-10T04:00:00.000Z");
    const next = scheduledAfterQuietHours(config, instant);
    expect(localHourInTimeZone(config.timeZone, next)).toBe(8);
    expect(next.getTime()).toBeGreaterThan(instant.getTime());
    expect(localDateKeyInTimeZone(config.timeZone, next)).toBe("2026-12-10");
  });
});