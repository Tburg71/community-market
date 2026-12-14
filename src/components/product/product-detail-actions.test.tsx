import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProductDetailActions } from "@/components/product/product-detail-actions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

afterEach(() => {
  cleanup();
});

describe("ProductDetailActions", () => {
  it("disables Publish on draft when no sales channel is enabled", () => {
    render(
      <ProductDetailActions
        productId="prod_1"
        status="draft"
        canDelete
        publishSnapshot={{
          priceCents: null,
          acceptTrade: false,
          auctionEnabled: false,
          sizeUnit: "lb",
          sizeUnitNote: null,
        }}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Publish product" }),
    ).toBeDisabled();
    expect(
      screen.getByText(/Enable a price, trade, and\/or auction/),
    ).toBeTruthy();
  });

  it("enables Publish on draft when a price is set", () => {
    render(
      <ProductDetailActions
        productId="prod_1"
        status="draft"
        canDelete
        publishSnapshot={{
          priceCents: 500,
          acceptTrade: false,
          auctionEnabled: false,
          sizeUnit: "lb",
          sizeUnitNote: null,
        }}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Publish product" }),
    ).not.toBeDisabled();
  });
});