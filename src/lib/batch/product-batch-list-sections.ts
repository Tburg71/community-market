export type ProductBatchListSectionItem = {
  id: string;
  creationEventId: string;
  isInMultiBatchGroup: boolean;
};

export type ProductBatchListSection<T extends ProductBatchListSectionItem> =
  | { kind: "single"; batch: T }
  | { kind: "group"; creationEventId: string; batches: T[] };

/**
 * Splits a sorted batch list into single rows vs adjacent runs that share a
 * multi-batch creation event. Preserves input order; only consecutive group
 * members are wrapped together.
 */
export function sectionProductBatchList<T extends ProductBatchListSectionItem>(
  batches: T[],
): Array<ProductBatchListSection<T>> {
  const sections: Array<ProductBatchListSection<T>> = [];
  let index = 0;

  while (index < batches.length) {
    const batch = batches[index];
    if (!batch.isInMultiBatchGroup) {
      sections.push({ kind: "single", batch });
      index += 1;
      continue;
    }

    const eventId = batch.creationEventId;
    const groupBatches: T[] = [batch];
    index += 1;

    while (
      index < batches.length &&
      batches[index].isInMultiBatchGroup &&
      batches[index].creationEventId === eventId
    ) {
      groupBatches.push(batches[index]);
      index += 1;
    }

    sections.push({
      kind: "group",
      creationEventId: eventId,
      batches: groupBatches,
    });
  }

  return sections;
}