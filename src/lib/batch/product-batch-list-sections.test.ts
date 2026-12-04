import { describe, expect, it } from "vitest";

import {
  sectionProductBatchList,
  type ProductBatchListSectionItem,
} from "@/lib/batch/product-batch-list-sections";

type Row = ProductBatchListSectionItem & { label: string };

function row(
  id: string,
  creationEventId: string,
  isInMultiBatchGroup: boolean,
): Row {
  return { id, creationEventId, isInMultiBatchGroup, label: id };
}

describe("sectionProductBatchList", () => {
  it("returns only singles when no multi-batch rows", () => {
    const batches = [
      row("a", "e1", false),
      row("b", "e2", false),
    ];
    expect(sectionProductBatchList(batches)).toEqual([
      { kind: "single", batch: batches[0] },
      { kind: "single", batch: batches[1] },
    ]);
  });

  it("groups consecutive multi-batch rows with the same event", () => {
    const batches = [
      row("a", "evt-1", true),
      row("b", "evt-1", true),
      row("c", "solo", false),
    ];
    expect(sectionProductBatchList(batches)).toEqual([
      {
        kind: "group",
        creationEventId: "evt-1",
        batches: [batches[0], batches[1]],
      },
      { kind: "single", batch: batches[2] },
    ]);
  });

  it("splits non-adjacent members of the same event into separate sections", () => {
    const batches = [
      row("a", "evt-1", true),
      row("b", "solo", false),
      row("c", "evt-1", true),
    ];
    expect(sectionProductBatchList(batches)).toEqual([
      { kind: "group", creationEventId: "evt-1", batches: [batches[0]] },
      { kind: "single", batch: batches[1] },
      { kind: "group", creationEventId: "evt-1", batches: [batches[2]] },
    ]);
  });
});