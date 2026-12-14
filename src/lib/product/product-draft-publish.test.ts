import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  dispatchProductCreatedKeywordAlerts: vi.fn().mockResolvedValue(1),
  productCreate: vi.fn(),
  productFindUniqueOrThrow: vi.fn(),
  findFirst: vi.fn(),
  productUpdate: vi.fn(),
  replaceProductChannels: vi.fn(),
  syncProductMediaFromUploads: vi.fn(),
  groupBy: vi.fn(),
}));

vi.mock("@/lib/product/keyword-create-notifications", () => ({
  dispatchProductCreatedKeywordAlerts: mocks.dispatchProductCreatedKeywordAlerts,
}));

vi.mock("@/lib/product/channels", () => ({
  replaceProductChannels: mocks.replaceProductChannels,
}));

vi.mock("@/lib/media/attach-product-media", () => ({
  syncProductMediaFromUploads: mocks.syncProductMediaFromUploads,
}));

vi.mock("@/lib/delivery-config/service", () => ({
  getDeliveryDefaultsForNewProduct: vi.fn().mockResolvedValue({
    deliveryAvailable: false,
    deliveryRadiusZipsOverride: null,
    deliveryFeeCentsOverride: null,
  }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          product: {
            create: mocks.productCreate,
            findFirst: mocks.findFirst,
            findUniqueOrThrow: mocks.productFindUniqueOrThrow,
            update: mocks.productUpdate,
          },
          batch: { updateMany: vi.fn() },
        }),
    ),
    batch: { groupBy: mocks.groupBy },
  },
}));

import { createProduct, patchProduct } from "@/lib/product/service";

const baseBody = {
  name: "Farm milk",
  description: null as string | null,
  grouping: "food" as const,
  sizeValue: 1,
  sizeUnit: "gallon" as const,
  sizeUnitNote: null as string | null,
  priceCents: 800,
  acceptTrade: false,
  auctionEnabled: false,
  mediaUploadIds: [] as string[],
  defaultBatchQuantity: null as number | null,
  deliveryAvailable: false,
  deliveryRadiusZipsOverride: null as string[] | null,
  deliveryFeeCentsOverride: null as number | null,
};

function mockCreatedProduct(status: "draft" | "active") {
  return {
    id: "prod_1",
    producerId: "producer_1",
    name: baseBody.name,
    description: null,
    grouping: "food",
    sizeValue: { toString: () => "1" },
    sizeUnit: "gallon",
    sizeUnitNote: null,
    defaultBatchQuantity: null,
    deliveryAvailable: false,
    deliveryRadiusZipsOverride: null,
    deliveryFeeCentsOverride: null,
    status,
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    channels: [
      {
        channel: "buy_now",
        enabled: true,
        config: { price_cents: 800 },
      },
    ],
    media: [],
    mediaUploads: [],
  };
}

describe("product draft publish keyword alerts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.replaceProductChannels.mockResolvedValue(undefined);
    mocks.syncProductMediaFromUploads.mockResolvedValue({ ok: true });
    mocks.groupBy.mockResolvedValue([]);
  });

  it("allows draft create without sales channels in service layer", async () => {
    mocks.productCreate.mockResolvedValue({ id: "prod_1" });
    mocks.productFindUniqueOrThrow.mockResolvedValue(mockCreatedProduct("draft"));

    await createProduct("producer_1", {
      ...baseBody,
      priceCents: null,
      acceptTrade: false,
      auctionEnabled: false,
      publish: false,
    });

    expect(mocks.productCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "draft" }),
      }),
    );
  });

  it("skips keyword dispatch on draft create", async () => {
    mocks.productCreate.mockResolvedValue({ id: "prod_1" });
    mocks.productFindUniqueOrThrow.mockResolvedValue(mockCreatedProduct("draft"));

    await createProduct("producer_1", { ...baseBody, publish: false });

    await vi.waitFor(() => {
      expect(mocks.dispatchProductCreatedKeywordAlerts).not.toHaveBeenCalled();
    });
    expect(mocks.productCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "draft" }),
      }),
    );
  });

  it("fires keyword dispatch once on publish create", async () => {
    mocks.productCreate.mockResolvedValue({ id: "prod_1" });
    mocks.productFindUniqueOrThrow.mockResolvedValue(mockCreatedProduct("active"));

    await createProduct("producer_1", { ...baseBody, publish: true });

    await vi.waitFor(() => {
      expect(mocks.dispatchProductCreatedKeywordAlerts).toHaveBeenCalledTimes(1);
    });
  });

  it("fires keyword dispatch on draft to active patch publish", async () => {
    mocks.findFirst.mockResolvedValue({
      id: "prod_1",
      status: "draft",
      sizeUnit: "gallon",
      sizeUnitNote: null,
      channels: [
        {
          channel: "buy_now",
          enabled: true,
          config: { price_cents: 800 },
        },
      ],
    });
    mocks.productFindUniqueOrThrow.mockResolvedValue(mockCreatedProduct("active"));

    await patchProduct("producer_1", "prod_1", { publish: true });

    await vi.waitFor(() => {
      expect(mocks.dispatchProductCreatedKeywordAlerts).toHaveBeenCalledTimes(1);
    });
    expect(mocks.productUpdate).toHaveBeenCalled();
  });

  it("patch with priceCents null clears buy_now price on draft save", async () => {
    mocks.findFirst.mockResolvedValue({
      id: "prod_1",
      status: "draft",
      sizeUnit: "gallon",
      sizeUnitNote: null,
      channels: [
        {
          channel: "buy_now",
          enabled: true,
          config: { price_cents: 1500 },
        },
      ],
    });
    mocks.productFindUniqueOrThrow.mockResolvedValue({
      ...mockCreatedProduct("draft"),
      channels: [],
    });

    await patchProduct("producer_1", "prod_1", { priceCents: null });

    expect(mocks.replaceProductChannels).toHaveBeenCalledWith(
      expect.anything(),
      "prod_1",
      expect.objectContaining({ priceCents: null }),
    );
  });

  it("does not re-fire keyword dispatch when saving an active product", async () => {
    mocks.findFirst.mockResolvedValue({
      id: "prod_1",
      status: "active",
      sizeUnit: "gallon",
      sizeUnitNote: null,
      channels: [
        {
          channel: "buy_now",
          enabled: true,
          config: { price_cents: 800 },
        },
      ],
    });
    mocks.productFindUniqueOrThrow.mockResolvedValue(mockCreatedProduct("active"));

    await patchProduct("producer_1", "prod_1", { name: "Updated milk" });

    await vi.waitFor(() => {
      expect(mocks.dispatchProductCreatedKeywordAlerts).not.toHaveBeenCalled();
    });
  });
});