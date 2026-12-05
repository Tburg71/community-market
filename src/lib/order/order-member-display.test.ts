import { describe, expect, it } from "vitest";

import {
  canMemberCancelOrder,
  formatPickupAddressLine,
} from "./order-member-display";

describe("formatPickupAddressLine", () => {
  it("formats a single-line US address", () => {
    expect(
      formatPickupAddressLine({
        streetAddress: "123 Main St",
        city: "Springfield",
        state: "IL",
        postalCode: "62704",
      }),
    ).toBe("123 Main St, Springfield, IL 62704");
  });
});

describe("canMemberCancelOrder", () => {
  const closeFuture = new Date("2026-12-20T12:00:00.000Z");
  const now = new Date("2026-12-10T12:00:00.000Z");

  it("allows cancel for ordered + open batch before close", () => {
    expect(
      canMemberCancelOrder(
        { status: "ordered" },
        { status: "open", closeAt: closeFuture },
        now,
      ),
    ).toBe(true);
  });

  it("blocks cancel when batch has closed by time", () => {
    expect(
      canMemberCancelOrder(
        { status: "ordered" },
        { status: "open", closeAt: new Date("2026-12-01T12:00:00.000Z") },
        now,
      ),
    ).toBe(false);
  });
});