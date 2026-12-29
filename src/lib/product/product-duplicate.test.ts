import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  productCreate: vi.fn(),
  findFirst: vi.fn(),
  productFindUniqueOrThrow: vi.fn(),
  replaceProductChannels: vi.fn(),
  groupBy: vi.fn(),
  syncProductMediaFromUploads: vi.fn(),
}));

vi.mock("@/lib/product/channels", () => ({
  replaceProductChannels: mocks.replaceProductChannels,
}));

vi.mock("@/lib/media/attach-product-media", () => ({
  syncProductMediaFromUploads: mocks.syncProductMediaFromUploads,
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
          },
        }),
    ),
    batch: { groupBy: mocks.groupBy },
  },
}));

import {
  duplicateProduct,
  duplicateProductName,
} from "@/lib/product/service";

function sourceProduct() {
  return {
    id: "prod_source",
    producerId: "producer_1",
    name: "Raw milk",
    description: "Fresh daily",
    grouping: "food" as const,
    sizeValue: { toString: () => "1" },
    sizeUnit: "gallon" as const,
    sizeUnitNote: null,
    defaultBatchQuantity: 12,
    deliveryAvailable: true,
    deliveryRadiusZipsOverride: ["60601"],
    deliveryFeeCentsOverride: 500,
    status: "active" as const,
    channels: [
      {
        channel: "buy_now",
        enabled: true,
        config: { price_cents: 800 },
      },
      { channel: "trade", enabled: true, config: {} },
      { channel: "auction", enabled: false, config: {} },
    ],
  };
}

function duplicatedRow() {
  return {
    id: "prod_copy",
    producerId: "producer_1",
    name: "Raw milk (copy)",
    description: "Fresh daily",
    grouping: "food",
    sizeValue: { toString: () => "1" },
    sizeUnit: "gallon",
    sizeUnitNote: null,
    defaultBatchQuantity: 12,
    deliveryAvailable: true,
    deliveryRadiusZipsOverride: ["60601"],
    deliveryFeeCentsOverride: 500,
    status: "draft",
    createdAt: new Date("2026-01-02T12:00:00.000Z"),
    channels: [
      {
        channel: "buy_now",
        enabled: true,
        config: { price_cents: 800 },
      },
      { channel: "trade", enabled: true, config: {} },
      { channel: "auction", enabled: false, config: {} },
    ],
    media: [],
    mediaUploads: [],
  };
}

describe("duplicateProductName", () => {
  it("appends (copy) suffix", () => {
    expect(duplicateProductName("Eggs")).toBe("Eggs (copy)");
  });

  it("truncates long names to fit max length", () => {
    const long = "a".repeat(120);
    const result = duplicateProductName(long);
    expect(result.length).toBeLessThanOrEqual(120);
    expect(result.endsWith("(copy)")).toBe(true);
  });
});

describe("duplicateProduct (UC-P-27)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.replaceProductChannels.mockResolvedValue(undefined);
    mocks.groupBy.mockResolvedValue([]);
  });

  it("creates draft with copied scalars and channels, no media sync", async () => {
    mocks.findFirst.mockResolvedValue(sourceProduct());
    mocks.productCreate.mockResolvedValue({ id: "prod_copy" });
    mocks.productFindUniqueOrThrow.mockResolvedValue(duplicatedRow());

    const result = await duplicateProduct("producer_1", "prod_source");

    expect(mocks.productCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "draft",
          name: "Raw milk (copy)",
          description: "Fresh daily",
          defaultBatchQuantity: 12,
          deliveryAvailable: true,
        }),
      }),
    );
    expect(mocks.replaceProductChannels).toHaveBeenCalledWith(
      expect.anything(),
      "prod_copy",
      {
        priceCents: 800,
        acceptTrade: true,
        auctionEnabled: false,
      },
    );
    expect(mocks.syncProductMediaFromUploads).not.toHaveBeenCalled();
    expect(result?.status).toBe("draft");
    expect(result?.media).toEqual([]);
    expect(result?.mediaUploadIds).toEqual([]);
  });

  it("returns null when source is not owned", async () => {
    mocks.findFirst.mockResolvedValue(null);
    const result = await duplicateProduct("producer_1", "prod_other");
    expect(result).toBeNull();
    expect(mocks.productCreate).not.toHaveBeenCalled();
  });

  it("allows duplicate when source has no enabled channels", async () => {
    const noChannels = {
      ...sourceProduct(),
      status: "draft" as const,
      channels: [
        { channel: "buy_now", enabled: false, config: {} },
        { channel: "trade", enabled: false, config: {} },
        { channel: "auction", enabled: false, config: {} },
      ],
    };
    mocks.findFirst.mockResolvedValue(noChannels);
    mocks.productCreate.mockResolvedValue({ id: "prod_copy" });
    mocks.productFindUniqueOrThrow.mockResolvedValue({
      ...duplicatedRow(),
      channels: noChannels.channels,
    });

    await duplicateProduct("producer_1", "prod_source");

    expect(mocks.replaceProductChannels).toHaveBeenCalledWith(
      expect.anything(),
      "prod_copy",
      {
        priceCents: null,
        acceptTrade: false,
        auctionEnabled: false,
      },
    );
  });
});