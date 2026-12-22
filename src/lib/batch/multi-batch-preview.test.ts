import { describe, expect, it, vi } from "vitest";

import {
  BATCH_CLOSE_IN_PAST_MESSAGE,
  BATCH_PICKUP_IN_PAST_MESSAGE,
} from "./types";
import {
  buildMultiBatchPreview,
  multiBatchPreviewRowReactKey,
  PICKUP_HOURS_MISMATCH_WARNING,
} from "./multi-batch-preview";

describe("buildMultiBatchPreview", () => {
  const pickupHours = [
    { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
    { day_of_week: "monday" as const, start_time: "08:00", end_time: "11:00" },
  ];

  it("marks all seven daily batches valid when range starts tomorrow", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    vi.setSystemTime(now);

    const { preview, validCount, skippedCount } = buildMultiBatchPreview({
      fromDate: "2026-12-03",
      toDate: "2026-12-09",
      frequency: "daily",
      closePattern: "24h_before",
      pickupHours,
      usState: "IL",
      now,
    });

    expect(preview).toHaveLength(7);
    expect(validCount).toBe(7);
    expect(skippedCount).toBe(0);
    expect(preview.every((row) => row.valid)).toBe(true);

    vi.useRealTimers();
  });

  it("skips invalid batches when start date is today", () => {
    const now = new Date("2026-12-02T18:00:00.000Z");
    vi.setSystemTime(now);

    const { preview, validCount, skippedCount } = buildMultiBatchPreview({
      fromDate: "2026-12-02",
      toDate: "2026-12-04",
      frequency: "daily",
      closePattern: "24h_before",
      pickupHours,
      usState: "IL",
      now,
    });

    expect(preview.length).toBeGreaterThan(0);
    expect(validCount).toBeLessThan(preview.length);
    expect(skippedCount).toBeGreaterThan(0);
    const skipped = preview.filter((row) => !row.valid);
    expect(
      skipped.some(
        (row) =>
          row.error === BATCH_CLOSE_IN_PAST_MESSAGE ||
          row.error === BATCH_PICKUP_IN_PAST_MESSAGE,
      ),
    ).toBe(true);

    vi.useRealTimers();
  });

  it("applies shared openAt to preview rows", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const sharedOpen = new Date("2026-12-02T15:00:00.000Z");
    const { preview } = buildMultiBatchPreview({
      fromDate: "2026-12-10",
      toDate: "2026-12-11",
      frequency: "daily",
      closePattern: "24h_before",
      pickupHours,
      usState: "IL",
      openAt: sharedOpen,
      now,
    });

    expect(
      preview
        .filter((row) => row.valid)
        .every((row) => row.openAt === sharedOpen.toISOString()),
    ).toBe(true);
  });

  it("warns when pickup hours do not match batch day", () => {
    const now = new Date("2026-12-02T18:00:00.000Z");
    const { preview } = buildMultiBatchPreview({
      fromDate: "2026-12-10",
      toDate: "2026-12-10",
      frequency: "daily",
      closePattern: "24h_before",
      pickupHours,
      usState: "IL",
      now,
    });

    expect(preview[0]?.warning).toBe(PICKUP_HOURS_MISMATCH_WARNING);
  });
});

describe("multiBatchPreviewRowReactKey", () => {
  it("keeps keys unique when multiple locations share the same pickup date", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const pickupHours = [
      { day_of_week: "wednesday" as const, start_time: "09:00", end_time: "12:00" },
    ];
    const built = buildMultiBatchPreview({
      fromDate: "2026-12-23",
      toDate: "2026-12-23",
      frequency: "daily",
      closePattern: "24h_before",
      pickupHours,
      usState: "IL",
      now,
    });
    const merged = [
      ...built.preview.map((row) => ({ ...row, pickupLocationId: "loc-a" })),
      ...built.preview.map((row) => ({ ...row, pickupLocationId: "loc-b" })),
    ];
    const keys = merged.map((row) => multiBatchPreviewRowReactKey(row));
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });
});