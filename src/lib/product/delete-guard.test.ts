import { describe, expect, it } from "vitest";

import { isProductDeleteBlockingStatus } from "@/lib/product/active-batches";

describe("product delete guard", () => {
  it("blocks delete for active lifecycle batches", () => {
    expect(isProductDeleteBlockingStatus("open")).toBe(true);
    expect(isProductDeleteBlockingStatus("ready")).toBe(true);
  });

  it("allows delete when batches are terminal", () => {
    expect(isProductDeleteBlockingStatus("picked_up")).toBe(false);
    expect(isProductDeleteBlockingStatus("cancelled")).toBe(false);
  });
});