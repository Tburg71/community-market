import { describe, expect, it } from "vitest";

import type { Batch } from "@prisma/client";

import {
  browseCardAvailabilitySuffix,
  isMtoOfferingBatch,
  summarizeAvailability,
} from "@/lib/member/browse-catalog";

function batch(
  overrides: Partial<Batch> & Pick<Batch, "status">,
): Pick<
  Batch,
  | "status"
  | "availableQuantity"
  | "mode"
  | "effectivePickupWindow"
  | "sourceOfferingBatchId"
> {
  return {
    availableQuantity: 10,
    mode: "batch",
    effectivePickupWindow: null,
    sourceOfferingBatchId: null,
    ...overrides,
  };
}

describe("isMtoOfferingBatch", () => {
  it("identifies open MTO offering rows", () => {
    expect(
      isMtoOfferingBatch({
        mode: "made_to_order",
        sourceOfferingBatchId: null,
      }),
    ).toBe(true);
    expect(
      isMtoOfferingBatch({
        mode: "made_to_order",
        sourceOfferingBatchId: "offering",
      }),
    ).toBe(false);
  });
});

describe("summarizeAvailability", () => {
  it("shows Available now for open MTO offerings without a pickup window", () => {
    const summary = summarizeAvailability([
      batch({
        status: "open",
        mode: "made_to_order",
        effectivePickupWindow: null,
      }),
      batch({
        status: "open",
        mode: "made_to_order",
        effectivePickupWindow: null,
      }),
    ]);
    expect(summary).toEqual({
      kind: "available",
      label: "Available now",
      soonestPickupAt: null,
    });
  });

  it("prefers the soonest dated open batch when mixed with MTO offerings", () => {
    const pickup = { start_ts: "2026-06-15T16:00:00.000Z", end_ts: "2026-06-15T20:00:00.000Z" };
    const summary = summarizeAvailability([
      batch({
        status: "open",
        mode: "made_to_order",
        effectivePickupWindow: null,
      }),
      batch({
        status: "open",
        mode: "batch",
        effectivePickupWindow: pickup,
      }),
    ]);
    expect(summary.kind).toBe("available");
    expect(summary.label).toMatch(/^Available \w+, Jun 1[45]/);
    expect(summary.soonestPickupAt).toBe(pickup.start_ts);
  });

  it("keeps Soon for batch mode rows without a pickup window", () => {
    const summary = summarizeAvailability([
      batch({ status: "open", mode: "batch", effectivePickupWindow: null }),
    ]);
    expect(summary.label).toBe("Available Soon");
  });

  it("shows available for Case 3 pool stock when batch row quantity is null", () => {
    const summary = summarizeAvailability([
      {
        status: "open",
        mode: "batch",
        availableQuantity: 8,
        effectivePickupWindow: null,
        sourceOfferingBatchId: null,
        memberPicksHandoffDate: true,
      },
    ]);
    expect(summary).toEqual({
      kind: "available",
      label: "Available now",
      soonestPickupAt: null,
    });
  });

  it("marks sold out when Case 3 pool quantity is zero", () => {
    const summary = summarizeAvailability([
      {
        status: "open",
        mode: "batch",
        availableQuantity: 0,
        effectivePickupWindow: null,
        sourceOfferingBatchId: null,
        memberPicksHandoffDate: true,
      },
    ]);
    expect(summary.kind).toBe("sold_out");
    expect(summary.label).toBe("Sold out");
  });
});

describe("browseCardAvailabilitySuffix", () => {
  it("counts only dated batches for the dates suffix", () => {
    const pickup = { start_ts: "2026-06-15T16:00:00.000Z", end_ts: "2026-06-15T20:00:00.000Z" };
    expect(
      browseCardAvailabilitySuffix([
        batch({ status: "open", effectivePickupWindow: pickup }),
        batch({ status: "open", effectivePickupWindow: pickup }),
        batch({
          status: "open",
          mode: "made_to_order",
          effectivePickupWindow: null,
        }),
      ]),
    ).toBe(" · 2 dates");
  });

  it("shows locations for multiple MTO offerings without dated batches", () => {
    expect(
      browseCardAvailabilitySuffix([
        batch({
          status: "open",
          mode: "made_to_order",
          effectivePickupWindow: null,
        }),
        batch({
          status: "open",
          mode: "made_to_order",
          effectivePickupWindow: null,
        }),
      ]),
    ).toBe(" · 2 locations");
  });

  it("returns empty for a single listable batch", () => {
    expect(
      browseCardAvailabilitySuffix([
        batch({
          status: "open",
          mode: "made_to_order",
          effectivePickupWindow: null,
        }),
      ]),
    ).toBe("");
  });
});