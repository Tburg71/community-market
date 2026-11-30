import { describe, expect, it } from "vitest";

import { buildProductChannelRows } from "@/lib/product/channels";

describe("product channels", () => {
  it("creates buy now when price is set", () => {
    const rows = buildProductChannelRows("prod1", {
      priceCents: 500,
      acceptTrade: false,
      auctionEnabled: false,
    });
    const buyNow = rows.find((r) => r.channel === "buy_now");
    expect(buyNow?.enabled).toBe(true);
    expect(buyNow?.config).toEqual({ price_cents: 500 });
  });

  it("keeps auction channel row", () => {
    const rows = buildProductChannelRows("prod1", {
      priceCents: null,
      acceptTrade: false,
      auctionEnabled: true,
    });
    expect(rows.find((r) => r.channel === "auction")?.enabled).toBe(true);
  });
});