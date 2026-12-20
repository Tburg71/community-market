import { describe, expect, it } from "vitest";

import {
  canMemberCancelOrder,
  canMemberConfirmReceipt,
  formatOrderItemQuantityLine,
  formatOrderItemTotalLine,
  formatPickupAddressLine,
} from "./order-member-display";

describe("formatOrderItemQuantityLine", () => {
  it("labels quantity and size for readable multi-unit orders", () => {
    expect(formatOrderItemQuantityLine(2, "1 gal")).toBe(
      "Quantity: 2 × 1 gal",
    );
    expect(formatOrderItemQuantityLine(1, "1 gallon")).toBe(
      "Quantity: 1 × 1 gallon",
    );
  });
});

describe("formatOrderItemTotalLine", () => {
  it("prefixes formatted line total with Total", () => {
    expect(formatOrderItemTotalLine(1000)).toBe("Total: $10.00");
  });
});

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

  it("allows confirm receipt only when ready (UC-B-15)", () => {
    expect(canMemberConfirmReceipt({ status: "ready" })).toBe(true);
    expect(canMemberConfirmReceipt({ status: "ordered" })).toBe(false);
    expect(canMemberConfirmReceipt({ status: "picked_up" })).toBe(false);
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