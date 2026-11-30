import { beforeEach, describe, expect, it, vi } from "vitest";

import { patchProducerDeliveryConfig } from "@/lib/delivery-config/service";

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";

describe("patchProducerDeliveryConfig", () => {
  const tx = {
    producerDeliveryConfig: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockReset();
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn(tx as never),
    );
    tx.producerDeliveryConfig.findUnique.mockReset();
    tx.producerDeliveryConfig.upsert.mockReset();
    tx.product.findMany.mockReset();
    tx.product.updateMany.mockReset();
  });

  it("syncs deliveryAvailable to inheriting products when default changes", async () => {
    tx.producerDeliveryConfig.findUnique.mockResolvedValue({
      producerId: "p1",
      deliveryAvailableDefault: true,
      deliveryRadiusZips: ["62704"],
      deliveryFeeCents: null,
    });
    tx.producerDeliveryConfig.upsert.mockResolvedValue({
      producerId: "p1",
      deliveryAvailableDefault: false,
      deliveryRadiusZips: ["62704"],
      deliveryFeeCents: null,
    });
    tx.product.findMany.mockResolvedValue([
      {
        id: "inherit",
        deliveryAvailable: true,
        deliveryRadiusZipsOverride: null,
        deliveryFeeCentsOverride: null,
      },
      {
        id: "override",
        deliveryAvailable: true,
        deliveryRadiusZipsOverride: ["62701"],
        deliveryFeeCentsOverride: null,
      },
    ]);

    await patchProducerDeliveryConfig("p1", {
      deliveryAvailableDefault: false,
    });

    expect(tx.product.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["inherit"] } },
      data: { deliveryAvailable: false },
    });
  });
});