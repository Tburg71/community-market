import { prisma } from "@/lib/db";
import { deliverDeferredSmsMessage } from "@/lib/sms/deliver";

export type ProcessDeferredSmsResult = {
  processed: number;
  failed: number;
};

/** Sends outbound SMS rows deferred for quiet hours whose schedule time has passed. */
export async function runProcessDeferredSmsJob(
  now = new Date(),
): Promise<ProcessDeferredSmsResult> {
  const due = await prisma.smsMessage.findMany({
    where: {
      status: "deferred",
      scheduledFor: { lte: now },
    },
    select: { id: true },
    take: 100,
    orderBy: { scheduledFor: "asc" },
  });

  let processed = 0;
  let failed = 0;
  for (const row of due) {
    const before = await prisma.smsMessage.findUnique({
      where: { id: row.id },
      select: { status: true },
    });
    await deliverDeferredSmsMessage(row.id);
    const after = await prisma.smsMessage.findUnique({
      where: { id: row.id },
      select: { status: true },
    });
    if (after?.status === "sent" || after?.status === "delivered") {
      processed += 1;
    } else if (after?.status === "failed" && before?.status === "deferred") {
      failed += 1;
    }
  }

  return { processed, failed };
}