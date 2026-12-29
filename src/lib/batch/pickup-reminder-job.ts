import type { BatchStatus } from "@prisma/client";

import { timezoneForUsState } from "@/lib/batch/state-timezone";
import { dispatchPickupReminderOrderSms } from "@/lib/batch/batch-ready-sms";
import { prisma } from "@/lib/db";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import {
  localDateKeyInTimeZone,
  localHourInTimeZone,
} from "@/lib/sms/member-local-time";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export const PICKUP_REMINDER_LOCAL_HOUR = 8;

export type PickupReminderJobResult = {
  sent: number;
  skippedAlreadySent: number;
  batchesConsidered: number;
};

export function shouldSendPickupRemindersForBatch(input: {
  batchStatus: BatchStatus;
  readyActualAt: Date | null;
  pickupWindowStart: Date | null;
  pickupState: string;
  now: Date;
  localHour?: number;
}): boolean {
  if (input.batchStatus === "cancelled") return false;
  if (input.batchStatus !== "ready") return false;
  if (!input.readyActualAt) return false;
  if (!input.pickupWindowStart) return false;

  const timeZone = timezoneForUsState(input.pickupState);
  const hour =
    input.localHour ?? localHourInTimeZone(timeZone, input.now);
  if (hour !== PICKUP_REMINDER_LOCAL_HOUR) return false;

  const todayKey = localDateKeyInTimeZone(timeZone, input.now);
  const pickupDayKey = localDateKeyInTimeZone(
    timeZone,
    input.pickupWindowStart,
  );
  return todayKey === pickupDayKey;
}

async function pickupReminderAlreadySent(
  orderId: string,
  memberId: string,
): Promise<boolean> {
  const marker = `/order/${orderId}`;
  const row = await prisma.smsMessage.findFirst({
    where: {
      personId: memberId,
      templateKey: SMS_TEMPLATE_KEYS.pickupReminder,
      direction: "outbound",
      body: { contains: marker },
      status: { in: ["sent", "delivered", "deferred"] },
    },
    select: { id: true },
  });
  return Boolean(row);
}

/** UC-S-10 — morning pickup reminders at 8:00 local on pickup day (§14, §8.2). */
export async function runPickupReminderJob(options?: {
  now?: Date;
}): Promise<PickupReminderJobResult> {
  const now = options?.now ?? new Date();

  const batches = await prisma.batch.findMany({
    where: {
      status: "ready",
      readyActualAt: { not: null },
    },
    select: {
      id: true,
      status: true,
      readyActualAt: true,
      effectivePickupWindow: true,
      pickupLocation: { select: { state: true } },
      orders: {
        where: {
          status: "ready",
          fulfillmentMethod: "pickup",
        },
        select: {
          id: true,
          memberId: true,
          pickupLocationSnapshot: true,
          producer: { select: { displayName: true } },
        },
      },
    },
  });

  let sent = 0;
  let skippedAlreadySent = 0;
  let batchesConsidered = 0;

  for (const batch of batches) {
    const pickupStart = pickupWindowStart(batch.effectivePickupWindow);
    const eligible = shouldSendPickupRemindersForBatch({
      batchStatus: batch.status,
      readyActualAt: batch.readyActualAt,
      pickupWindowStart: pickupStart,
      pickupState: batch.pickupLocation.state,
      now,
    });
    if (!eligible) continue;

    batchesConsidered += 1;

    for (const order of batch.orders) {
      if (await pickupReminderAlreadySent(order.id, order.memberId)) {
        skippedAlreadySent += 1;
        continue;
      }

      const dispatched = await dispatchPickupReminderOrderSms({
        orderId: order.id,
        memberId: order.memberId,
        producerName: order.producer.displayName,
        pickupLocationSnapshot: order.pickupLocationSnapshot,
      });
      if (dispatched) sent += 1;
    }
  }

  return { sent, skippedAlreadySent, batchesConsidered };
}