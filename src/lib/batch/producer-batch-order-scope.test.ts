import { describe, expect, it } from "vitest";

import {
  canArchiveMtoOfferingWithSlices,
  canDeleteMtoOfferingWithSlices,
} from "./producer-batch-order-scope";

describe("MTO offering retention with slices", () => {
  const offeringOpen = {
    status: "open" as const,
    orderCount: 0,
    archivedAt: null,
  };

  it("blocks delete when any slice has orders", () => {
    expect(
      canDeleteMtoOfferingWithSlices(offeringOpen, [
        { status: "open", orderCount: 2, archivedAt: null },
        { status: "closed", orderCount: 0, archivedAt: null },
      ]),
    ).toBe(false);
  });

  it("allows delete when offering and every slice are deletable", () => {
    expect(
      canDeleteMtoOfferingWithSlices(offeringOpen, [
        { status: "open", orderCount: 0, archivedAt: null },
        { status: "cancelled", orderCount: 0, archivedAt: null },
      ]),
    ).toBe(true);
  });

  it("allows archive when slice orders exist even if offering row has zero orders", () => {
    expect(
      canArchiveMtoOfferingWithSlices(offeringOpen, [
        { status: "ready", orderCount: 3, archivedAt: null },
      ]),
    ).toBe(true);
  });

  it("rejects archive when offering alone could be deleted and slices are empty", () => {
    expect(canArchiveMtoOfferingWithSlices(offeringOpen, [])).toBe(false);
  });
});