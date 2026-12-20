import { describe, expect, it } from "vitest";

import { formatOrderPlacedLine } from "@/lib/order/order-member-display";

import {
  formatActivityOrderPickupLine,
  formatOrderDetailLine,
  isActiveBidRow,
  isActiveOrderStatus,
  isActiveQueueStatus,
  isPastBidRow,
  resolveBidDisplayStatus,
} from "./member-activity-display";

describe("order activity classification", () => {
  it("treats ordered and ready as active", () => {
    expect(isActiveOrderStatus("ordered")).toBe(true);
    expect(isActiveOrderStatus("ready")).toBe(true);
    expect(isActiveOrderStatus("picked_up")).toBe(false);
  });
});

describe("formatOrderDetailLine", () => {
  it("formats a single line item", () => {
    expect(
      formatOrderDetailLine([
        { quantity: 1, unitPriceCents: 800, sizeLine: "gallon" },
      ]),
    ).toBe("Quantity: 1 × gallon · Total: $8.00");
  });

  it("summarizes multiple items", () => {
    expect(
      formatOrderDetailLine([
        { quantity: 1, unitPriceCents: 800, sizeLine: "gallon" },
        { quantity: 2, unitPriceCents: 600, sizeLine: "lb" },
      ]),
    ).toBe("2 items · Total: $20.00");
  });
});

describe("formatOrderPlacedLine", () => {
  it("prefixes timeline-formatted requested time with Placed", () => {
    const line = formatOrderPlacedLine("2026-11-12T15:42:00.000Z");
    expect(line).toMatch(/^Placed /);
    expect(line).toMatch(/Nov/);
  });
});

describe("formatActivityOrderPickupLine", () => {
  it("shows picked-up date for completed orders", () => {
    const pickedUp = new Date("2026-10-12T15:00:00.000Z");
    const line = formatActivityOrderPickupLine("picked_up", null, pickedUp);
    expect(line).toMatch(/Picked up/);
  });
});

describe("bid display status", () => {
  it("shows winning when member leads an open auction", () => {
    expect(
      resolveBidDisplayStatus({
        bidStatus: "active",
        auctionStatus: "open",
        bidAmountCents: 2500,
        currentHighCents: 2500,
        isHighBidder: true,
      }),
    ).toBe("Winning");
  });

  it("shows outbid when auction is open and member is behind", () => {
    expect(
      resolveBidDisplayStatus({
        bidStatus: "active",
        auctionStatus: "open",
        bidAmountCents: 2000,
        currentHighCents: 2500,
        isHighBidder: false,
      }),
    ).toBe("Outbid");
  });

  it("classifies open auction bids as active only when bid is active", () => {
    expect(
      isActiveBidRow({ bidStatus: "active", auctionStatus: "open" }),
    ).toBe(true);
    expect(
      isPastBidRow({ bidStatus: "lost", auctionStatus: "closed" }),
    ).toBe(true);
  });
});

describe("queue activity classification", () => {
  it("treats waiting and notified as active", () => {
    expect(isActiveQueueStatus("waiting")).toBe(true);
    expect(isActiveQueueStatus("notified")).toBe(true);
    expect(isActiveQueueStatus("fulfilled")).toBe(false);
  });
});