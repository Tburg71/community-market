import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireProducerAccess: vi.fn(),
  createProduct: vi.fn(),
  listProducerProducts: vi.fn(),
  getDeliveryDefaultsForNewProduct: vi.fn(),
}));

vi.mock("@/lib/api/producer-auth", () => ({
  requireProducerAccess: mocks.requireProducerAccess,
}));

vi.mock("@/lib/product/service", () => ({
  createProduct: mocks.createProduct,
  listProducerProducts: mocks.listProducerProducts,
}));

vi.mock("@/lib/delivery-config/service", () => ({
  getDeliveryDefaultsForNewProduct: mocks.getDeliveryDefaultsForNewProduct,
}));

import { POST } from "@/app/api/products/route";

describe("POST /api/products", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireProducerAccess.mockResolvedValue({ ok: true, userId: "prod_1" });
    mocks.createProduct.mockResolvedValue({
      id: "product_1",
      status: "draft",
    });
  });

  it("creates a draft with minimal body (no publish flag)", async () => {
    const response = await POST(
      new Request("https://example.test/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Farm eggs" }),
      }),
    );
    expect(response.status).toBe(201);
    expect(mocks.createProduct).toHaveBeenCalledWith(
      "prod_1",
      expect.objectContaining({
        name: "Farm eggs",
        publish: false,
        sizeValue: 1,
        sizeUnit: "lb",
      }),
    );
  });

  it("returns 422 for draft with empty name, not wizard fallback", async () => {
    const response = await POST(
      new Request("https://example.test/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "   " }),
      }),
    );
    expect(response.status).toBe(422);
    expect(mocks.createProduct).not.toHaveBeenCalled();
  });

  it("returns publish validation errors for publish intent", async () => {
    const response = await POST(
      new Request("https://example.test/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publish: true,
          name: "Farm eggs",
          grouping: "food",
          sizeValue: 1,
          sizeUnit: "lb",
          priceCents: null,
          acceptTrade: false,
          auctionEnabled: false,
        }),
      }),
    );
    expect(response.status).toBe(422);
    expect(mocks.createProduct).not.toHaveBeenCalled();
  });
});