import { describe, expect, it } from "vitest";

import {
  formatAdminOrderProductSummary,
  totalOrderItemQuantity,
} from "./admin-order-display";

describe("admin order display", () => {
  it("sums line item quantities", () => {
    expect(
      totalOrderItemQuantity([{ quantity: 2 }, { quantity: 3 }]),
    ).toBe(5);
    expect(totalOrderItemQuantity([])).toBe(0);
  });

  it("formats list product summary with quantity", () => {
    expect(formatAdminOrderProductSummary("Raw milk", 2)).toBe(
      "Raw milk · Qty 2",
    );
  });
});