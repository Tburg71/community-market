import { describe, expect, it } from "vitest";

import {
  allProducerBatchesArchivable,
  allProducerBatchesDeletable,
  canArchiveProducerBatch,
  canDeleteProducerBatch,
  countArchivableProducerBatches,
  countDeletableProducerBatches,
} from "./producer-batch-retention";

describe("canDeleteProducerBatch", () => {
  it("allows delete for scheduled or open with zero orders", () => {
    expect(
      canDeleteProducerBatch({ status: "scheduled", orderCount: 0, archivedAt: null }),
    ).toBe(true);
    expect(
      canDeleteProducerBatch({ status: "open", orderCount: 0, archivedAt: null }),
    ).toBe(true);
  });

  it("allows delete for cancelled with zero orders", () => {
    expect(
      canDeleteProducerBatch({ status: "cancelled", orderCount: 0, archivedAt: null }),
    ).toBe(true);
  });

  it("rejects delete when orders exist or status is past open", () => {
    expect(
      canDeleteProducerBatch({ status: "open", orderCount: 1, archivedAt: null }),
    ).toBe(false);
    expect(
      canDeleteProducerBatch({ status: "closed", orderCount: 0, archivedAt: null }),
    ).toBe(false);
    expect(
      canDeleteProducerBatch({ status: "scheduled", orderCount: 0, archivedAt: new Date() }),
    ).toBe(false);
  });
});

describe("canArchiveProducerBatch", () => {
  it("allows archive when delete is not allowed but batch has orders", () => {
    expect(
      canArchiveProducerBatch({ status: "open", orderCount: 2, archivedAt: null }),
    ).toBe(true);
    expect(
      canArchiveProducerBatch({ status: "scheduled", orderCount: 1, archivedAt: null }),
    ).toBe(true);
  });

  it("allows archive for terminal statuses without orders", () => {
    expect(
      canArchiveProducerBatch({ status: "picked_up", orderCount: 0, archivedAt: null }),
    ).toBe(true);
    expect(
      canArchiveProducerBatch({ status: "closed", orderCount: 0, archivedAt: null }),
    ).toBe(true);
  });

  it("allows archive for cancelled batch with orders", () => {
    expect(
      canArchiveProducerBatch({ status: "cancelled", orderCount: 2, archivedAt: null }),
    ).toBe(true);
  });

  it("rejects archive when delete is allowed or already archived", () => {
    expect(
      canArchiveProducerBatch({ status: "scheduled", orderCount: 0, archivedAt: null }),
    ).toBe(false);
    expect(
      canArchiveProducerBatch({ status: "open", orderCount: 0, archivedAt: null }),
    ).toBe(false);
    expect(
      canArchiveProducerBatch({ status: "closed", orderCount: 1, archivedAt: new Date() }),
    ).toBe(false);
  });
});

describe("bulk producer batch retention", () => {
  it("requires every batch to qualify for delete all or archive all", () => {
    const mixed = [
      { status: "open" as const, orderCount: 0, archivedAt: null },
      { status: "closed" as const, orderCount: 0, archivedAt: null },
    ];
    expect(countDeletableProducerBatches(mixed)).toBe(1);
    expect(countArchivableProducerBatches(mixed)).toBe(1);
    expect(allProducerBatchesDeletable(mixed)).toBe(false);
    expect(allProducerBatchesArchivable(mixed)).toBe(false);

    const allDelete = [
      { status: "open" as const, orderCount: 0, archivedAt: null },
      { status: "cancelled" as const, orderCount: 0, archivedAt: null },
    ];
    expect(allProducerBatchesDeletable(allDelete)).toBe(true);
    expect(allProducerBatchesArchivable(allDelete)).toBe(false);

    const allArchive = [
      { status: "closed" as const, orderCount: 2, archivedAt: null },
      { status: "picked_up" as const, orderCount: 0, archivedAt: null },
    ];
    expect(allProducerBatchesArchivable(allArchive)).toBe(true);
  });
});