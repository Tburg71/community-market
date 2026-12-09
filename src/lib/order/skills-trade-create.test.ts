import { beforeEach, describe, expect, it, vi } from "vitest";

const txCreate = vi.fn();
const txCreateMany = vi.fn();
const txItemCreate = vi.fn();
const txFindMany = vi.fn();
const batchHasActiveBids = vi.fn();

vi.mock("@/lib/order/active-bids", () => ({
  batchHasActiveBids: (...args: unknown[]) => batchHasActiveBids(...args),
}));

vi.mock("@/lib/order/order-notifications", () => ({
  dispatchSkillsTradeOrderNotification: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    skillWanted: { findMany: vi.fn() },
    product: { findFirst: vi.fn() },
    batch: { findUnique: vi.fn() },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        order: { create: txCreate },
        orderSkillWanted: { createMany: txCreateMany, findMany: txFindMany },
        orderItem: { create: txItemCreate },
      }),
  },
}));

import { prisma } from "@/lib/db";

import {
  ORDER_SKILLS_TRADE_EMPTY_MESSAGE,
  ORDER_SKILLS_TRADE_MULTI_PRODUCER_MESSAGE,
} from "./types";
import { createMemberSkillsTradeOrder } from "./skills-trade-create";

describe("createMemberSkillsTradeOrder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    batchHasActiveBids.mockResolvedValue(false);
    vi.mocked(prisma.skillWanted.findMany).mockResolvedValue([
      { id: "skill_1", producerId: "producer_1", skill: "Farm labor" },
      { id: "skill_2", producerId: "producer_1", skill: "Web design" },
    ] as never);
    vi.mocked(prisma.person.findUnique).mockImplementation(
      async (args: { where: { id: string } }) => {
        if (args.where.id === "member_1") {
          return { id: "member_1", postalCode: "62704" } as never;
        }
        if (args.where.id === "producer_1") {
          return {
            id: "producer_1",
            producerDeliveryConfig: {
              deliveryAvailableDefault: false,
              deliveryRadiusZips: null,
              deliveryFeeCents: null,
            },
          } as never;
        }
        return null;
      },
    );
    txCreate.mockResolvedValue({
      id: "order_skills",
      status: "ordered",
      saleChannel: "trade",
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
      memberNote: "I can help weekends",
      deliveryFeeCents: null,
      requestedAt: new Date(),
    });
    txFindMany.mockResolvedValue([
      { skillWanted: { skill: "Farm labor" } },
      { skillWanted: { skill: "Web design" } },
    ]);
  });

  it("creates order with two OrderSkillWanted rows", async () => {
    const result = await createMemberSkillsTradeOrder("member_1", {
      saleChannel: "trade",
      paymentPreference: "trade",
      skillWantedIds: ["skill_1", "skill_2"],
      memberNote: "I can help weekends",
      fulfillmentMethod: "pickup",
      productId: null,
      batchId: null,
    });

    expect(result.orderId).toBe("order_skills");
    expect(txCreateMany).toHaveBeenCalledWith({
      data: [
        { orderId: "order_skills", skillWantedId: "skill_1" },
        { orderId: "order_skills", skillWantedId: "skill_2" },
      ],
    });
    expect(txItemCreate).not.toHaveBeenCalled();
  });

  it("rejects skills from multiple producers (UC-SC-36)", async () => {
    vi.mocked(prisma.skillWanted.findMany).mockResolvedValue([
      { id: "skill_1", producerId: "producer_1", skill: "Farm labor" },
      { id: "skill_2", producerId: "producer_2", skill: "Accounting" },
    ] as never);

    await expect(
      createMemberSkillsTradeOrder("member_1", {
        saleChannel: "trade",
        paymentPreference: "trade",
        skillWantedIds: ["skill_1", "skill_2"],
        memberNote: "Offer",
        fulfillmentMethod: "pickup",
        productId: null,
        batchId: null,
      }),
    ).rejects.toMatchObject({
      message: ORDER_SKILLS_TRADE_MULTI_PRODUCER_MESSAGE,
      status: 422,
    });
  });

  it("rejects empty skill list (UC-SC-35)", async () => {
    await expect(
      createMemberSkillsTradeOrder("member_1", {
        saleChannel: "trade",
        paymentPreference: "trade",
        skillWantedIds: [],
        memberNote: "Offer",
        fulfillmentMethod: "pickup",
        productId: null,
        batchId: null,
      }),
    ).rejects.toMatchObject({
      message: ORDER_SKILLS_TRADE_EMPTY_MESSAGE,
      status: 422,
    });
  });
});