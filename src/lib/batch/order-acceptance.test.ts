import { describe, expect, it } from "vitest";

import {
  BATCH_NOT_OPEN_YET_MESSAGE,
  BATCH_ORDERING_CLOSED_MESSAGE,
  BATCH_PAUSED_MESSAGE,
  batchOrderRejectionMessage,
  isBatchAcceptingOrders,
} from "./order-acceptance";

const closeAt = new Date("2026-06-16T14:00:00.000Z");
const beforeClose = new Date("2026-06-16T13:59:59.999Z");
const atClose = new Date("2026-06-16T14:00:00.000Z");
const afterClose = new Date("2026-06-16T14:00:01.000Z");

describe("isBatchAcceptingOrders", () => {
  it("accepts open, unpaused batches before close_ts", () => {
    expect(
      isBatchAcceptingOrders({
        status: "open",
        paused: false,
        closeAt,
        now: beforeClose,
      }),
    ).toBe(true);
  });

  it("rejects when status is open but close_ts has passed (lifecycle not yet closed)", () => {
    expect(
      isBatchAcceptingOrders({
        status: "open",
        paused: false,
        closeAt,
        now: afterClose,
      }),
    ).toBe(false);
  });

  it("rejects at exact close boundary", () => {
    expect(
      isBatchAcceptingOrders({
        status: "open",
        paused: false,
        closeAt,
        now: atClose,
      }),
    ).toBe(false);
  });

  it("rejects paused open batches", () => {
    expect(
      isBatchAcceptingOrders({
        status: "open",
        paused: true,
        closeAt,
        now: beforeClose,
      }),
    ).toBe(false);
  });

  it("rejects non-open statuses", () => {
    expect(
      isBatchAcceptingOrders({
        status: "scheduled",
        paused: false,
        closeAt,
        now: beforeClose,
      }),
    ).toBe(false);
  });
});

describe("batchOrderRejectionMessage", () => {
  it("returns null when accepting orders", () => {
    expect(
      batchOrderRejectionMessage({
        status: "open",
        paused: false,
        closeAt,
        now: beforeClose,
      }),
    ).toBeNull();
  });

  it("returns closed message for open status past close_ts", () => {
    expect(
      batchOrderRejectionMessage({
        status: "open",
        paused: false,
        closeAt,
        now: afterClose,
      }),
    ).toBe(BATCH_ORDERING_CLOSED_MESSAGE);
  });

  it("returns paused message when paused", () => {
    expect(
      batchOrderRejectionMessage({
        status: "open",
        paused: true,
        closeAt,
        now: beforeClose,
      }),
    ).toBe(BATCH_PAUSED_MESSAGE);
  });

  it("returns not open yet for scheduled batch before close", () => {
    expect(
      batchOrderRejectionMessage({
        status: "scheduled",
        paused: false,
        closeAt,
        now: beforeClose,
      }),
    ).toBe(BATCH_NOT_OPEN_YET_MESSAGE);
  });
});