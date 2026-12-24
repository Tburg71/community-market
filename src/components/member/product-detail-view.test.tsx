import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProductDetailView } from "@/components/member/product-detail-view";
import type { ProductDetailDto } from "@/lib/member/product-detail-service";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("next/image", () => ({
  default: function MockImage(props: { alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={props.alt} />;
  },
}));

function tradeProductDetail(): ProductDetailDto {
  const closeAt = new Date(Date.now() + 86_400_000).toISOString();
  return {
    product: {
      id: "prod_trade",
      name: "Farm eggs",
      grouping: "food",
      thumbnailUrl: null,
      priceCents: 1200,
      sizeValue: 1,
      sizeUnit: "dozen",
      sizeUnitNote: null,
      acceptTrade: true,
      description: "Fresh eggs.",
      producer: {
        id: "producer_1",
        displayName: "Rosa's Kitchen",
        slug: "rosas-kitchen",
        trustBadgeTier: "established",
        logoUrl: null,
        city: "Springfield",
        postalCode: "62704",
      },
      effectiveDelivery: {
        eligible: false,
        feeCents: null,
        zips: [],
      },
      favorite: false,
    },
    media: [],
    deliveryLines: {
      primary: "Pickup only",
      showUpdateZip: false,
    },
    mtoOfferings: [],
    mtoOffering: null,
    batches: [
      {
        id: "batch_1",
        status: "open",
        mode: "batch",
        availableQuantity: 5,
        pickupStart: new Date(Date.now() + 172_800_000).toISOString(),
        pickupEnd: null,
        pickupLabel: "Sat, Dec 13",
        locationLabel: "Farm stand",
        city: "Springfield",
        postalCode: "62704",
        state: "IL",
        soldOut: false,
        orderingClosed: false,
        acceptingOrders: true,
        closeAt,
        hasActiveBid: false,
        openAuction: null,
      },
    ],
    subscribed: true,
    producerSkills: ["farm labor"],
    producerTagline: "Pasture-raised in Springfield.",
    canBid: true,
    canJoinQueue: true,
    memberQueueEntry: null,
    paymentAcceptsLine: null,
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ProductDetailView about producer (M4)", () => {
  beforeEach(() => {
    push.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => tradeProductDetail(),
      }),
    );
  });

  it("renders About this producer with padding for buy+trade sticky stack", async () => {
    render(<ProductDetailView productId="prod_trade" />);

    await waitFor(() => {
      expect(screen.getByText("ABOUT THIS PRODUCER")).toBeInTheDocument();
    });

    expect(screen.getByText(/Looking for: farm labor/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all skills wanted" })).toHaveAttribute(
      "href",
      "/skills?producerId=producer_1",
    );

    const root = document.querySelector("[data-member-sticky-cta-pad]");
    expect(root).not.toBeNull();
    expect((root as HTMLElement).style.paddingBottom).toContain("12rem");
  });
});