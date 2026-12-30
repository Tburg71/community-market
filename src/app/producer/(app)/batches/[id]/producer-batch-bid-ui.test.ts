import { describe, expect, it } from "vitest";

import { producerBidUiAllowed } from "@/lib/batch/food-fulfillment-producer";

describe("producer batch bid UI guard", () => {
  it("hides bid flows for food products", () => {
    expect(producerBidUiAllowed("food")).toBe(false);
    expect(producerBidUiAllowed("livestock")).toBe(true);
  });
});