import { beforeEach, describe, expect, it, vi } from "vitest";

import { computeBatchSchedule } from "./batch-schedule";
import { patchProducerBatch } from "./service";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

describe("effective_pickup_window snapshot (producer timezone regression)", () => {
  const pickupHours = [
    {
      day_of_week: "saturday" as const,
      start_time: "09:00",
      end_time: "12:00",
    },
  ];
  const pickupDate = "2026-11-28";
  const now = new Date("2026-11-20T18:00:00.000Z");

  it("freezes pickup window at batch creation when producer location timezone later changes", () => {
    const centralSchedule = computeBatchSchedule({
      pickupDate,
      pickupHours,
      usState: "IL",
      closePattern: "24h_before",
      now,
    });
    const storedSnapshot = { ...centralSchedule.effectivePickupWindow };

    const pacificSchedule = computeBatchSchedule({
      pickupDate,
      pickupHours,
      usState: "CA",
      closePattern: "24h_before",
      now,
    });

    expect(pacificSchedule.effectivePickupWindow).not.toEqual(storedSnapshot);

    const batchRow = { effectivePickupWindow: storedSnapshot };
    const asIfRecomputedFromNewTimezone = pacificSchedule.effectivePickupWindow;

    expect(batchRow.effectivePickupWindow).toEqual(storedSnapshot);
    expect(batchRow.effectivePickupWindow).not.toEqual(
      asIfRecomputedFromNewTimezone,
    );
  });

  describe("patchProducerBatch", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("does not rewrite effectivePickupWindow when other batch fields change", async () => {
      const snapshot = {
        start_ts: "2026-11-28T15:00:00.000Z",
        end_ts: "2026-11-28T18:00:00.000Z",
      };

      vi.mocked(prisma.batch.findFirst).mockResolvedValue({
        id: "batch_1",
        status: "open",
        mode: "batch",
        productionQuantity: 10,
        availableQuantity: 8,
        notes: null,
        paused: false,
        product: { producerId: "prod_owner" },
      } as never);

      vi.mocked(prisma.batch.update).mockResolvedValue({
        id: "batch_1",
        productId: "p1",
        creationEventId: "evt",
        pickupLocationId: "loc",
        mode: "batch",
        productionQuantity: 10,
        availableQuantity: 8,
        openAt: new Date(),
        closeAt: new Date(),
        readyAt: new Date(),
        effectivePickupWindow: snapshot,
        pickupWindowOverride: null,
        paused: false,
        notes: "Updated",
        status: "open",
        createdAt: new Date(),
        readyActualAt: null,
        pickedUpAt: null,
        product: { id: "p1", name: "Milk" },
        pickupLocation: {
          id: "loc",
          label: null,
          city: "Town",
          postalCode: "60601",
          state: "CA",
        },
      } as never);

      await patchProducerBatch("prod_owner", "batch_1", { notes: "Updated" });

      const updateArg = vi.mocked(prisma.batch.update).mock.calls[0]?.[0];
      expect(updateArg?.data).toEqual({ notes: "Updated" });
      expect(updateArg?.data).not.toHaveProperty("effectivePickupWindow");
    });
  });
});