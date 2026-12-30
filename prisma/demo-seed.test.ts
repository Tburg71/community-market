import { describe, expect, it } from "vitest";

import { serializeProduct } from "../src/lib/product/serialize";

import {
  assertDemoSeedInvariants,
  disconnectDemoSeedClient,
  seedDemoEnvironment,
} from "./demo-seed";
import { DEMO_PRODUCT_NAMES } from "./demo-seed-constants";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe("demo seed (T10.4)", () => {
  it("buy_now channel config uses price_cents for product serialization", () => {
    const product = {
      id: "prod-demo",
      name: DEMO_PRODUCT_NAMES.tomatoes,
      description: null,
      grouping: "food" as const,
      foodFulfillmentKind: "ready_now" as const,
      sizeValue: 1,
      sizeUnit: "lb" as const,
      sizeUnitNote: null,
      defaultBatchQuantity: null,
      deliveryAvailable: false,
      deliveryRadiusZipsOverride: null,
      deliveryFeeCentsOverride: null,
      status: "active" as const,
      createdAt: new Date("2026-01-01T12:00:00.000Z"),
      producerId: "person-demo",
      channels: [
        {
          id: "ch-buy",
          productId: "prod-demo",
          channel: "buy_now" as const,
          enabled: true,
          config: { price_cents: 600 },
        },
      ],
      media: [],
    };
    const dto = serializeProduct(product, {
      batchCount: 1,
      activeBatchCount: 1,
    });
    expect(dto.channels.buyNow.priceCents).toBe(600);
    expect(
      serializeProduct(
        {
          ...product,
          channels: [
            {
              ...product.channels[0]!,
              config: { priceCents: 600 },
            },
          ],
        },
        { batchCount: 1, activeBatchCount: 1 },
      ).channels.buyNow.priceCents,
    ).toBeNull();
  });

  it.skipIf(!hasDatabase)("seeds and satisfies acceptance inventory", async () => {
    await seedDemoEnvironment();
    await expect(assertDemoSeedInvariants()).resolves.toBeUndefined();
    await disconnectDemoSeedClient();
  });
});