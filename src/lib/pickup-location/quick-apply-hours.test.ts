import { describe, expect, it } from "vitest";

import { mergeQuickApplyHours } from "@/lib/pickup-location/quick-apply-hours";

describe("mergeQuickApplyHours", () => {
  it("adds windows for weekdays when list is empty", () => {
    const result = mergeQuickApplyHours(
      [],
      ["monday", "tuesday", "wednesday", "thursday", "friday"],
      "09:00",
      "17:00",
    );
    expect(result).toHaveLength(5);
    expect(result.map((w) => w.day_of_week)).toEqual([
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
    ]);
    expect(result.every((w) => w.start_time === "09:00" && w.end_time === "17:00")).toBe(
      true,
    );
  });

  it("replaces existing window for the same day", () => {
    const existing = [
      { day_of_week: "monday" as const, start_time: "08:00", end_time: "10:00" },
      { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
    ];
    const result = mergeQuickApplyHours(
      existing,
      ["monday"],
      "09:00",
      "17:00",
    );
    expect(result).toHaveLength(2);
    const monday = result.find((w) => w.day_of_week === "monday");
    expect(monday).toEqual({
      day_of_week: "monday",
      start_time: "09:00",
      end_time: "17:00",
    });
    expect(result.find((w) => w.day_of_week === "saturday")).toEqual(
      existing[1],
    );
  });

  it("dedupes by day when existing had duplicate rows", () => {
    const existing = [
      { day_of_week: "friday" as const, start_time: "08:00", end_time: "09:00" },
      { day_of_week: "friday" as const, start_time: "10:00", end_time: "11:00" },
    ];
    const result = mergeQuickApplyHours(existing, ["friday"], "09:00", "17:00");
    expect(result.filter((w) => w.day_of_week === "friday")).toHaveLength(1);
    expect(result).toHaveLength(1);
  });

  it("orders results Monday through Sunday", () => {
    const result = mergeQuickApplyHours(
      [{ day_of_week: "sunday", start_time: "10:00", end_time: "14:00" }],
      ["wednesday", "monday"],
      "09:00",
      "17:00",
    );
    expect(result.map((w) => w.day_of_week)).toEqual([
      "monday",
      "wednesday",
      "sunday",
    ]);
  });
});