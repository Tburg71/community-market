import { describe, expect, it } from "vitest";

import {
  parseCreateAuctionBody,
  validateConfirmWindowHours,
  validateEndsBeforeBatchClose,
} from "./validation";

describe("auction validation (UC-SC-28, UC-SC-61)", () => {
  it("rejects confirm window outside 1–24", () => {
    expect(validateConfirmWindowHours(0, 1, 24)).toMatch(
      /between 1 and 24 hours/,
    );
    expect(validateConfirmWindowHours(25, 1, 24)).toMatch(
      /between 1 and 24 hours/,
    );
    expect(validateConfirmWindowHours(12, 1, 24)).toBeNull();
  });

  it("rejects ends_ts + confirm window after batch close (UC-SC-28)", () => {
    const batchCloseAt = new Date("2026-11-14T02:00:00.000Z");
    const endsAt = new Date("2026-11-13T04:00:00.000Z");
    const error = validateEndsBeforeBatchClose({
      endsAt,
      confirmWindowHours: 24,
      batchCloseAt,
    });
    expect(error).toBe(
      "The bid must end at least 24 hours before the batch closes.",
    );
  });

  it("rejects quantity below 1 (UC-SC-58)", () => {
    const result = parseCreateAuctionBody({
      batchId: "b1",
      quantity: 0,
      endsAt: new Date().toISOString(),
    });
    expect(result.ok).toBe(false);
  });

  it("rejects negative reserve (UC-SC-59)", () => {
    const result = parseCreateAuctionBody({
      batchId: "b1",
      quantity: 1,
      reserveCents: -100,
      endsAt: new Date().toISOString(),
    });
    expect(result.ok).toBe(false);
  });

  it("accepts timing when confirmation fits before close", () => {
    const batchCloseAt = new Date("2026-11-14T02:00:00.000Z");
    const endsAt = new Date("2026-11-12T02:00:00.000Z");
    expect(
      validateEndsBeforeBatchClose({
        endsAt,
        confirmWindowHours: 24,
        batchCloseAt,
      }),
    ).toBeNull();
  });
});