import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    smsMessage: {
      groupBy: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

import { getSmsDeliveryAlertSummary } from "./sms-delivery-alert";

const groupBy = vi.mocked(prisma.smsMessage.groupBy);

describe("getSmsDeliveryAlertSummary", () => {
  beforeEach(() => {
    groupBy.mockReset();
  });

  it("activates when failure rate exceeds threshold with enough volume", async () => {
    groupBy.mockResolvedValue([
      { status: "failed", _count: { _all: 3 } },
      { status: "delivered", _count: { _all: 12 } },
    ] as never);

    const summary = await getSmsDeliveryAlertSummary(
      new Date("2026-06-10T00:00:00.000Z"),
    );
    expect(summary.active).toBe(true);
    expect(summary.failureCount).toBe(3);
    expect(summary.totalTracked).toBe(15);
  });

  it("stays inactive below minimum volume", async () => {
    groupBy.mockResolvedValue([
      { status: "failed", _count: { _all: 2 } },
      { status: "sent", _count: { _all: 3 } },
    ] as never);

    const summary = await getSmsDeliveryAlertSummary();
    expect(summary.active).toBe(false);
  });
});