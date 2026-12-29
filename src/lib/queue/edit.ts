import { prisma } from "@/lib/db";

import { QueueServiceError } from "./errors";
import { resolveTargetBatchId } from "./join";
import { parseTargetDateYmd } from "./pickup-date";
import { serializeQueueEntrySummary } from "./serialize";
import { QUEUE_EDIT_INVALID_MESSAGE } from "./types";
import type { UpdateQueueBody } from "./validation";

export async function updateQueueEntry(
  memberId: string,
  queueEntryId: string,
  body: UpdateQueueBody,
) {
  const entry = await prisma.queueEntry.findFirst({
    where: { id: queueEntryId, memberId },
  });

  if (!entry) {
    throw new QueueServiceError("Queue entry not found", 404);
  }

  if (entry.status !== "waiting") {
    throw new QueueServiceError(QUEUE_EDIT_INVALID_MESSAGE, 422);
  }

  const data: {
    quantity?: number;
    targetDate?: Date | null;
    batchId?: string | null;
  } = {};

  if (body.quantity !== undefined) {
    data.quantity = body.quantity;
  }

  if (body.targetDate !== undefined) {
    const targetDate =
      body.targetDate != null && body.targetDate !== ""
        ? parseTargetDateYmd(body.targetDate)
        : null;
    data.targetDate = targetDate;
    data.batchId = await resolveTargetBatchId(
      entry.productId,
      body.targetDate ?? null,
    );
  }

  const updated = await prisma.queueEntry.update({
    where: { id: entry.id },
    data,
  });

  return serializeQueueEntrySummary(updated);
}