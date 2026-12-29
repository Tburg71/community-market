import { beforeEach, describe, expect, it, vi } from "vitest";

const { findFirst, systemConfigFindUnique } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  systemConfigFindUnique: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    order: { findFirst },
    systemConfig: { findUnique: systemConfigFindUnique },
  },
}));

import { loadProducerOrderDetail } from "./producer-order-service";

const producerId = "producer_1";
const orderId = "order_skills_trade";
const now = new Date("2026-12-10T18:00:00.000Z");

function skillsOnlyOrder() {
  return {
    id: orderId,
    memberId: "member_1",
    producerId,
    batchId: null,
    status: "ordered" as const,
    paymentPreference: "trade" as const,
    memberNote: "Happy to help on weekends.",
    saleChannel: "trade" as const,
    fulfillmentMethod: "pickup" as const,
    pickupLocationSnapshot: null,
    deliveryFeeCents: null,
    settledAmountCents: null,
    settledNotes: null,
    pickedUpSource: null,
    requestedAt: new Date("2026-12-09T15:00:00.000Z"),
    readyAt: null,
    pickedUpAt: null,
    member: {
      displayName: "Alex Example",
      phoneE164: "+15555550100",
      postalCode: "62704",
    },
    producer: { displayName: "Rosa Farm" },
    batch: null,
    trustRatings: [],
    items: [],
    skillsWanted: [
      { skillWanted: { skill: "Farm labor" } },
      { skillWanted: { skill: "Web design" } },
    ],
  };
}

describe("loadProducerOrderDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    systemConfigFindUnique.mockResolvedValue({ trustRatingWindowDays: 14 });
  });

  it("loads skills trade orders with no product line items", async () => {
    findFirst.mockResolvedValue(skillsOnlyOrder());

    const detail = await loadProducerOrderDetail(producerId, orderId, now);

    expect(detail).not.toBeNull();
    expect(detail?.ref).toBe(orderId);
    expect(detail?.skillLabels).toEqual(["Farm labor", "Web design"]);
    expect(detail?.items).toEqual([]);
    expect(detail?.paymentLine).toContain("Trade");
  });

  it("returns null for another producer's order (UC-SC-92)", async () => {
    findFirst.mockResolvedValue(null);

    const detail = await loadProducerOrderDetail("producer_other", orderId, now);
    expect(detail).toBeNull();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: orderId, producerId: "producer_other" },
      }),
    );
  });

  it("returns null when the order has neither items nor skills", async () => {
    findFirst.mockResolvedValue({
      ...skillsOnlyOrder(),
      skillsWanted: [],
    });

    const detail = await loadProducerOrderDetail(producerId, orderId, now);
    expect(detail).toBeNull();
  });
});