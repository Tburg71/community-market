import { beforeEach, describe, expect, it, vi } from "vitest";

import { submitOrderTrustRating } from "./submit-trust-rating";
import { TrustRatingError } from "./trust-rating-errors";

const findUniqueOrder = vi.fn();
const findUniqueRating = vi.fn();
const createRating = vi.fn();
const systemConfigFindUnique = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    order: {
      findUnique: (...args: unknown[]) => findUniqueOrder(...args),
    },
    orderTrustRating: {
      findUnique: (...args: unknown[]) => findUniqueRating(...args),
      create: (...args: unknown[]) => createRating(...args),
    },
    systemConfig: {
      findUnique: (...args: unknown[]) => systemConfigFindUnique(...args),
    },
  },
}));

const pickedUpAt = new Date("2026-12-01T12:00:00.000Z");
const now = new Date("2026-12-05T12:00:00.000Z");

describe("submitOrderTrustRating", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    systemConfigFindUnique.mockResolvedValue({ trustRatingWindowDays: 14 });
    findUniqueRating.mockResolvedValue(null);
    createRating.mockResolvedValue({
      score: 5,
      submittedAt: now,
    });
  });

  it("rejects before picked_up (UC-SC-121)", async () => {
    findUniqueOrder.mockResolvedValue({
      id: "o1",
      status: "ready",
      memberId: "m1",
      producerId: "p1",
      pickedUpAt: null,
    });

    await expect(
      submitOrderTrustRating("m1", "o1", { score: 5 }, now),
    ).rejects.toMatchObject({
      message: expect.stringContaining("pickup"),
    });
  });

  it("rejects non-counterparty (UC-SC-126)", async () => {
    findUniqueOrder.mockResolvedValue({
      id: "o1",
      status: "picked_up",
      memberId: "m1",
      producerId: "p1",
      pickedUpAt,
    });

    await expect(
      submitOrderTrustRating("other", "o1", { score: 5 }, now),
    ).rejects.toBeInstanceOf(TrustRatingError);
    await expect(
      submitOrderTrustRating("other", "o1", { score: 5 }, now),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("rejects invalid score (UC-SC-123)", async () => {
    findUniqueOrder.mockResolvedValue({
      id: "o1",
      status: "picked_up",
      memberId: "m1",
      producerId: "p1",
      pickedUpAt,
    });

    await expect(
      submitOrderTrustRating("m1", "o1", { score: 6 }, now),
    ).rejects.toMatchObject({ status: 422 });
  });

  it("rejects duplicate rating (UC-SC-122)", async () => {
    findUniqueOrder.mockResolvedValue({
      id: "o1",
      status: "picked_up",
      memberId: "m1",
      producerId: "p1",
      pickedUpAt,
    });
    findUniqueRating.mockResolvedValue({ id: "r1" });

    await expect(
      submitOrderTrustRating("m1", "o1", { score: 4 }, now),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("rejects submission after window (UC-SC-125)", async () => {
    findUniqueOrder.mockResolvedValue({
      id: "o1",
      status: "picked_up",
      memberId: "m1",
      producerId: "p1",
      pickedUpAt,
    });

    await expect(
      submitOrderTrustRating(
        "m1",
        "o1",
        { score: 4 },
        new Date("2026-12-20T12:00:00.000Z"),
      ),
    ).rejects.toMatchObject({
      message: expect.stringContaining("closed"),
    });
  });

  it("creates rating for buyer on picked_up order", async () => {
    findUniqueOrder.mockResolvedValue({
      id: "o1",
      status: "picked_up",
      memberId: "m1",
      producerId: "p1",
      pickedUpAt,
    });

    const result = await submitOrderTrustRating(
      "m1",
      "o1",
      { score: 5, feedbackText: "Nice" },
      now,
    );

    expect(result.rateeId).toBe("p1");
    expect(createRating).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: "o1",
          raterId: "m1",
          rateeId: "p1",
          score: 5,
        }),
      }),
    );
  });
});