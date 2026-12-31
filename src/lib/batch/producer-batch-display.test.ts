import { describe, expect, it } from "vitest";

import {
  MTO_OFFERING_GROUP_ROW_LABEL,
  MTO_OFFERING_PICKUP_DETAIL_LABEL,
  formatProducerBatchGroupRowLabel,
  formatProducerBatchPickupDetailLine,
  formatProducerMtoOfferingAvailableLine,
  formatProducerPickupLocationLabel,
  sortProducerBatchGroupList,
} from "./producer-batch-display";

describe("formatProducerBatchGroupRowLabel", () => {
  it("labels MTO offering rows", () => {
    expect(
      formatProducerBatchGroupRowLabel(
        {
          mode: "made_to_order",
          sourceOfferingBatchId: null,
          effectivePickupWindow: null,
          openAt: "2025-12-20T00:00:00.000Z",
        },
        "TX",
      ),
    ).toBe(MTO_OFFERING_GROUP_ROW_LABEL);
  });

  it("includes pickup location on MTO offering rows in a group", () => {
    expect(
      formatProducerBatchGroupRowLabel(
        {
          mode: "made_to_order",
          sourceOfferingBatchId: null,
          effectivePickupWindow: null,
          openAt: "2025-12-20T00:00:00.000Z",
          pickupLocation: { label: "Farm stand", city: "Austin" },
        },
        "TX",
      ),
    ).toBe(`Farm stand · ${MTO_OFFERING_GROUP_ROW_LABEL}`);
  });

  it("includes pickup location for dated batches", () => {
    const label = formatProducerBatchGroupRowLabel(
      {
        mode: "batch",
        sourceOfferingBatchId: null,
        effectivePickupWindow: {
          start_ts: "2025-12-21T15:00:00.000Z",
          end_ts: "2025-12-21T18:00:00.000Z",
        },
        openAt: "2025-12-19T00:00:00.000Z",
        pickupLocation: { label: "Saturday market", city: "Dallas" },
      },
      "TX",
    );
    expect(label).toContain("Dec");
    expect(label).toContain("Saturday market");
  });

  it("formats pickup date for dated batches", () => {
    const label = formatProducerBatchGroupRowLabel(
      {
        mode: "batch",
        sourceOfferingBatchId: null,
        effectivePickupWindow: {
          start_ts: "2025-12-21T15:00:00.000Z",
          end_ts: "2025-12-21T18:00:00.000Z",
        },
        openAt: "2025-12-19T00:00:00.000Z",
      },
      "TX",
    );
    expect(label).toContain("Dec");
    expect(label).not.toBe("—");
  });
});

describe("formatProducerBatchPickupDetailLine", () => {
  it("uses checkout copy for MTO offering", () => {
    expect(
      formatProducerBatchPickupDetailLine(
        {
          mode: "made_to_order",
          sourceOfferingBatchId: null,
          effectivePickupWindow: null,
        },
        "IL",
      ),
    ).toBe(MTO_OFFERING_PICKUP_DETAIL_LABEL);
  });
});

describe("sortProducerBatchGroupList", () => {
  it("lists offering before dated slices", () => {
    const offering = {
      id: "off",
      mode: "made_to_order" as const,
      sourceOfferingBatchId: null,
      effectivePickupWindow: null,
      openAt: "2025-12-18T00:00:00.000Z",
    };
    const slice = {
      id: "slice",
      mode: "made_to_order" as const,
      sourceOfferingBatchId: "off",
      effectivePickupWindow: {
        start_ts: "2025-12-21T15:00:00.000Z",
        end_ts: "2025-12-21T18:00:00.000Z",
      },
      openAt: "2025-12-19T00:00:00.000Z",
    };
    const sorted = sortProducerBatchGroupList([slice, offering]);
    expect(sorted.map((row) => row.id)).toEqual(["off", "slice"]);
  });
});

describe("formatProducerPickupLocationLabel", () => {
  it("prefers label over city", () => {
    expect(
      formatProducerPickupLocationLabel({
        label: "Farm stand",
        city: "Austin",
      }),
    ).toBe("Farm stand");
  });
});

describe("formatProducerMtoOfferingAvailableLine", () => {
  it("shows dynamic schedulable total when provided", () => {
    expect(
      formatProducerMtoOfferingAvailableLine(
        {
          mode: "made_to_order",
          sourceOfferingBatchId: null,
          availableQuantity: null,
        },
        {
          totalRemaining: 12,
          maxSingleDayRemaining: 3,
          hasCapacityForQuantity: (q) => q <= 12,
        },
      ),
    ).toBe("12 schedulable across pickup days");
  });
});