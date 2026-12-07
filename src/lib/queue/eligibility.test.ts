import { describe, expect, it } from "vitest";

import { evaluateQueueJoinEligibility } from "./eligibility";
import {
  QUEUE_ORDER_DIRECTLY_MESSAGE,
  QUEUE_UNCAPPED_MTO_MESSAGE,
} from "./types";

const now = new Date("2026-06-15T15:00:00.000Z");

describe("evaluateQueueJoinEligibility", () => {
  it("rejects when open batch has stock (UC-SC order directly)", () => {
    const result = evaluateQueueJoinEligibility(
      [
        {
          status: "open",
          mode: "batch",
          productionQuantity: 5,
          availableQuantity: 2,
          paused: false,
          closeAt: new Date("2026-06-20T00:00:00.000Z"),
          openAt: new Date("2026-06-10T00:00:00.000Z"),
        },
      ],
      now,
    );
    expect(result).toEqual({
      allowed: false,
      message: QUEUE_ORDER_DIRECTLY_MESSAGE,
      status: 409,
    });
  });

  it("rejects uncapped made_to_order (UC-SC-32)", () => {
    const result = evaluateQueueJoinEligibility(
      [
        {
          status: "open",
          mode: "made_to_order",
          productionQuantity: null,
          availableQuantity: null,
          paused: false,
          closeAt: new Date("2026-06-20T00:00:00.000Z"),
          openAt: new Date("2026-06-10T00:00:00.000Z"),
        },
      ],
      now,
    );
    expect(result).toEqual({
      allowed: false,
      message: QUEUE_UNCAPPED_MTO_MESSAGE,
      status: 422,
    });
  });

  it("allows join when open batches are sold out", () => {
    const result = evaluateQueueJoinEligibility(
      [
        {
          status: "open",
          mode: "batch",
          productionQuantity: 3,
          availableQuantity: 0,
          paused: false,
          closeAt: new Date("2026-06-20T00:00:00.000Z"),
          openAt: new Date("2026-06-10T00:00:00.000Z"),
        },
      ],
      now,
    );
    expect(result).toEqual({ allowed: true });
  });
});