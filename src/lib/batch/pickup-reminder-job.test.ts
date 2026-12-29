import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: { findMany: vi.fn() },
    smsMessage: { findFirst: vi.fn() },
  },
}));

vi.mock("@/lib/batch/batch-ready-sms", () => ({
  dispatchPickupReminderOrderSms: vi.fn().mockResolvedValue(true),
}));

import { prisma } from "@/lib/db";

import { dispatchPickupReminderOrderSms } from "@/lib/batch/batch-ready-sms";

import {
  PICKUP_REMINDER_LOCAL_HOUR,
  runPickupReminderJob,
  shouldSendPickupRemindersForBatch,
} from "./pickup-reminder-job";

describe("shouldSendPickupRemindersForBatch", () => {
  const pickupStart = new Date("2026-06-15T16:00:00.000Z");

  it("requires ready status, ready_actual, pickup today at 8am local", () => {
    const now = new Date("2026-06-15T13:00:00.000Z");
    expect(
      shouldSendPickupRemindersForBatch({
        batchStatus: "ready",
        readyActualAt: new Date("2026-06-14T12:00:00.000Z"),
        pickupWindowStart: pickupStart,
        pickupState: "TX",
        now,
        localHour: PICKUP_REMINDER_LOCAL_HOUR,
      }),
    ).toBe(true);
  });

  it("skips cancelled batches (UC-S-10 A1)", () => {
    expect(
      shouldSendPickupRemindersForBatch({
        batchStatus: "cancelled",
        readyActualAt: new Date(),
        pickupWindowStart: pickupStart,
        pickupState: "TX",
        now: new Date(),
        localHour: PICKUP_REMINDER_LOCAL_HOUR,
      }),
    ).toBe(false);
  });

  it("skips when pickup window is not today in batch timezone", () => {
    expect(
      shouldSendPickupRemindersForBatch({
        batchStatus: "ready",
        readyActualAt: new Date(),
        pickupWindowStart: new Date("2026-06-16T16:00:00.000Z"),
        pickupState: "TX",
        now: new Date("2026-06-15T13:00:00.000Z"),
        localHour: PICKUP_REMINDER_LOCAL_HOUR,
      }),
    ).toBe(false);
  });

  it("skips outside the 8am local send window", () => {
    expect(
      shouldSendPickupRemindersForBatch({
        batchStatus: "ready",
        readyActualAt: new Date(),
        pickupWindowStart: pickupStart,
        pickupState: "TX",
        now: new Date("2026-06-15T13:00:00.000Z"),
        localHour: 9,
      }),
    ).toBe(false);
  });
});

describe("runPickupReminderJob", () => {
  it("dispatches reminders for ready pickup orders (UC-S-10)", async () => {
    const now = new Date("2026-06-15T13:00:00.000Z");

    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        id: "batch_1",
        status: "ready",
        readyActualAt: new Date("2026-06-14T12:00:00.000Z"),
        effectivePickupWindow: {
          start_ts: "2026-06-15T16:00:00.000Z",
          end_ts: "2026-06-15T20:00:00.000Z",
        },
        pickupLocation: { state: "TX" },
        orders: [
          {
            id: "order_1",
            memberId: "m1",
            pickupLocationSnapshot: {},
            producer: { displayName: "Rosa" },
          },
        ],
      },
    ] as never);

    vi.mocked(prisma.smsMessage.findFirst).mockResolvedValue(null);

    const result = await runPickupReminderJob({ now });
    expect(result.sent).toBe(1);
    expect(dispatchPickupReminderOrderSms).toHaveBeenCalledWith({
      orderId: "order_1",
      memberId: "m1",
      producerName: "Rosa",
      pickupLocationSnapshot: {},
    });
  });
});