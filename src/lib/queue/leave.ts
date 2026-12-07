import { prisma } from "@/lib/db";

import { QueueServiceError } from "./errors";
import { serializeQueueEntrySummary } from "./serialize";
import { QUEUE_LEAVE_INVALID_MESSAGE } from "./types";

export async function leaveQueueEntry(memberId: string, queueEntryId: string) {
  const entry = await prisma.queueEntry.findFirst({
    where: { id: queueEntryId, memberId },
  });

  if (!entry) {
    throw new QueueServiceError("Queue entry not found", 404);
  }

  if (entry.status !== "waiting" && entry.status !== "notified") {
    throw new QueueServiceError(QUEUE_LEAVE_INVALID_MESSAGE, 422);
  }

  const updated = await prisma.queueEntry.update({
    where: { id: entry.id },
    data: { status: "cancelled" },
  });

  return serializeQueueEntrySummary(updated);
}