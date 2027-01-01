/**
 * UC-SC-149 / UC-SC-150 — Case 3 pool and optional per-day cap concurrency.
 */
import { randomBytes } from "node:crypto";

import {
  BatchMode,
  BatchStatus,
  FoodFulfillmentKind,
  PrismaClient,
  ProductGrouping,
  ProductStatus,
  RoleKind,
  SizeUnit,
} from "@prisma/client";
import { describe, expect, it, beforeAll } from "vitest";

import { BATCH_SOLD_OUT_MESSAGE } from "../src/lib/batch/types";
import { createMemberProductOrder } from "../src/lib/order/order-create";
import { OrderServiceError } from "../src/lib/order/order-errors";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Case 3 pool concurrency", () => {
  const prisma = new PrismaClient();
  const suffix = randomBytes(4).toString("hex");

  describe("UC-SC-149 last pool unit race", () => {
    let anchorBatchId: string;
    let memberA: string;
    let memberB: string;
    let productId: string;

    beforeAll(async () => {
      const times = {
        openAt: new Date(Date.now() - 3_600_000),
        closeAt: new Date(Date.now() + 7 * 86_400_000),
        readyAt: new Date(Date.now() + 7 * 86_400_000 + 3_600_000),
      };
      const creationEventId = `case3-race-${suffix}`;

      const producer = await prisma.person.create({
        data: {
          email: `case3-prod-${suffix}@integration.test`,
          passwordHash: "hash",
          displayName: "Case3 producer",
          phoneE164: `+1555777${suffix.slice(0, 4)}`,
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });

      const pickup = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Stand",
          streetAddress: "1 Test",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
          pickupHours: [
            { day: "friday", start: "09:00", end: "12:00" },
            { day: "saturday", start: "09:00", end: "12:00" },
          ],
        },
      });

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `Case3 jam ${suffix}`,
          grouping: ProductGrouping.food,
          foodFulfillmentKind: FoodFulfillmentKind.ready_now,
          sizeValue: 1,
          sizeUnit: SizeUnit.each,
          status: ProductStatus.active,
          channels: {
            create: {
              channel: "buy_now",
              enabled: true,
              config: { price_cents: 800 },
            },
          },
        },
      });
      productId = product.id;

      await prisma.batchCapacityPool.create({
        data: {
          creationEventId,
          productionQuantity: 1,
          availableQuantity: 1,
          leadTimeDays: 0,
          memberPicksHandoffDate: true,
          listingOpenAt: times.openAt,
          listingCloseAt: times.closeAt,
        },
      });

      const anchor = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId,
          pickupLocationId: pickup.id,
          mode: BatchMode.batch,
          productionQuantity: null,
          availableQuantity: null,
          openAt: times.openAt,
          closeAt: times.closeAt,
          readyAt: times.readyAt,
          effectivePickupWindow: undefined,
          status: BatchStatus.open,
        },
      });
      anchorBatchId = anchor.id;

      const ma = await prisma.person.create({
        data: {
          email: `case3-a-${suffix}@integration.test`,
          passwordHash: "hash",
          displayName: "Buyer A",
          phoneE164: `+1555788${suffix.slice(0, 4)}`,
          roles: { create: { role: RoleKind.member } },
        },
      });
      const mb = await prisma.person.create({
        data: {
          email: `case3-b-${suffix}@integration.test`,
          passwordHash: "hash",
          displayName: "Buyer B",
          phoneE164: `+1555799${suffix.slice(0, 4)}`,
          roles: { create: { role: RoleKind.member } },
        },
      });
      memberA = ma.id;
      memberB = mb.id;
    });

    it("allows only one concurrent order for the last pool unit", async () => {
      const body = {
        productId,
        batchId: anchorBatchId,
        quantity: 1,
        fulfillmentMethod: "pickup" as const,
        paymentPreference: "cash" as const,
        memberNote: null,
        saleChannel: "buy_now" as const,
      };

      const results = await Promise.allSettled([
        createMemberProductOrder(memberA, {
          ...body,
          pickupLocalDate: "2027-06-04",
        }),
        createMemberProductOrder(memberB, {
          ...body,
          pickupLocalDate: "2027-06-05",
        }),
      ]);

      const successes = results.filter((r) => r.status === "fulfilled");
      const failures = results.filter((r) => r.status === "rejected");
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      const failure = failures[0] as PromiseRejectedResult;
      expect(failure.reason).toBeInstanceOf(OrderServiceError);
      expect((failure.reason as OrderServiceError).message).toBe(
        BATCH_SOLD_OUT_MESSAGE,
      );

      const pool = await prisma.batchCapacityPool.findFirstOrThrow({
        where: { creationEventId: { contains: "case3-race-" } },
      });
      expect(pool.availableQuantity).toBe(0);
    });
  });
});