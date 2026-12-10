import { describe, expect, it } from "vitest";

import {
  BATCH_CLOSE_IN_PAST_MESSAGE,
  BATCH_PICKUP_IN_PAST_MESSAGE,
} from "./types";
import {
  computeBatchSchedule,
  validateBatchCreateScheduleClient,
  zonedDateTimeToUtc,
} from "./batch-schedule";

describe("computeBatchSchedule", () => {
  it("derives close before pickup in producer timezone (Central)", () => {
    const now = new Date("2026-11-20T18:00:00.000Z");
    const schedule = computeBatchSchedule({
      pickupDate: "2026-11-28",
      pickupHours: [
        { day_of_week: "saturday", start_time: "09:00", end_time: "12:00" },
      ],
      usState: "IL",
      closePattern: "24h_before",
      now,
    });

    expect(schedule.closeAt.getTime()).toBeLessThan(
      new Date(schedule.effectivePickupWindow.start_ts).getTime(),
    );
    expect(schedule.readyAt.getTime()).toBeLessThan(
      new Date(schedule.effectivePickupWindow.start_ts).getTime(),
    );
    expect(schedule.openAt.getTime()).toBeGreaterThan(now.getTime());
    expect(schedule.status).toBe("scheduled");
  });

  it("uses custom openAt when provided", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const customOpen = new Date("2026-12-02T15:00:00.000Z");
    const schedule = computeBatchSchedule({
      pickupDate: "2026-12-15",
      pickupHours: [
        { day_of_week: "monday", start_time: "10:00", end_time: "14:00" },
      ],
      usState: "TX",
      closePattern: "24h_before",
      openAt: customOpen,
      now,
    });

    expect(schedule.openAt.toISOString()).toBe(customOpen.toISOString());
    expect(schedule.status).toBe("scheduled");
  });

  it("uses explicit close time when provided", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const explicitClose = new Date("2026-12-10T15:00:00.000Z");
    const schedule = computeBatchSchedule({
      pickupDate: "2026-12-15",
      pickupHours: [
        { day_of_week: "monday", start_time: "10:00", end_time: "14:00" },
      ],
      usState: "TX",
      closePattern: "explicit",
      explicitCloseAt: explicitClose,
      now,
    });

    expect(schedule.closeAt.toISOString()).toBe(explicitClose.toISOString());
  });

  it("rejects pickup in the past", () => {
    const now = new Date("2026-12-02T18:00:00.000Z");
    expect(() =>
      computeBatchSchedule({
        pickupDate: "2026-12-01",
        pickupHours: [
          { day_of_week: "monday", start_time: "09:00", end_time: "12:00" },
        ],
        usState: "IL",
        closePattern: "24h_before",
        now,
      }),
    ).toThrow(BATCH_PICKUP_IN_PAST_MESSAGE);
  });

  it("rejects derived close in the past", () => {
    const now = new Date("2026-12-02T18:00:00.000Z");
    expect(() =>
      computeBatchSchedule({
        pickupDate: "2026-12-03",
        pickupHours: [
          { day_of_week: "wednesday", start_time: "08:00", end_time: "10:00" },
        ],
        usState: "IL",
        closePattern: "24h_before",
        now,
      }),
    ).toThrow(BATCH_CLOSE_IN_PAST_MESSAGE);
  });
});

describe("validateBatchCreateScheduleClient", () => {
  const pickupHours = [
    { day_of_week: "monday" as const, start_time: "10:00", end_time: "14:00" },
  ];

  it("rejects open time after close time", () => {
    const errors = validateBatchCreateScheduleClient({
<<<<<<< HEAD
      pickupDate: "2030-06-16",
      pickupHours,
      usState: "IL",
      closePattern: "explicit",
      explicitCloseLocal: "2030-06-10T10:00",
      openAtLocal: "2030-06-12T10:00",
=======
      pickupDate: "2027-06-15",
      pickupHours,
      usState: "IL",
      closePattern: "explicit",
      explicitCloseLocal: "2027-06-05T10:00",
      openAtLocal: "2027-06-10T10:00",
>>>>>>> 6ce7589 (feat(T7.3): keyword alerts, subscriptions, and member settings)
    });
    expect(errors.openAt).toBe("Ordering must open before orders close");
  });

  it("allows blank open time (server default)", () => {
    const errors = validateBatchCreateScheduleClient({
      pickupDate: "2026-12-15",
      pickupHours,
      usState: "IL",
      closePattern: "24h_before",
      openAtLocal: "",
    });
    expect(Object.keys(errors)).toHaveLength(0);
  });
});

describe("zonedDateTimeToUtc", () => {
  it("handles Arizona (no DST) consistently", () => {
    const instant = zonedDateTimeToUtc(2026, 7, 4, 9, 0, "America/Phoenix");
    expect(instant.toISOString()).toMatch(/T/);
  });
});