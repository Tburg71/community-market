/**
 * Roving MTO: shared group day cap across offering locations (UC-SC-140).
 */
import { randomBytes } from "node:crypto";

import {
  BatchStatus,
  FulfillmentKind,
  PaymentPref,
  ProductGrouping,
  ProductStatus,
  RoleKind,
  SaleChannel,
  SizeUnit,
} from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createMemberProductOrder } from "../src/lib/order/order-create";
import { MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE } from "../src/lib/order/mto-errors";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "Roving MTO shared group day cap (UC-SC-140)",
  () => {
    const prisma = new PrismaClient();
    const suffix = randomBytes(4).toString("hex");
    let productId: string;
    let memberId: string;
    let offeringAId: string;
    let offeringBId: string;
    let creationEventId: string;
    let pickupLocalDate: string;

    const pickupHours = [
      {
        day_of_week: "tuesday" as const,
        start_time: "09:00",
        end_time: "12:00",
      },
    ];

    beforeAll(async () => {
      const producer = await prisma.person.create({
        data: {
          email: `roving-cap-producer-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Producer",
          phoneE164: `+1555400${suffix.slice(0, 4)}`,
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });

      const member = await prisma.person.create({
        data: {
          email: `roving-cap-member-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Member",
          phoneE164: `+1555411${suffix.slice(0, 4)}`,
          postalCode: "62704",
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      memberId = member.id;

      const [locationA, locationB] = await Promise.all([
        prisma.pickupLocation.create({
          data: {
            producerId: producer.id,
            label: `Loc A ${suffix}`,
            streetAddress: "1 A St",
            city: "Springfield",
            state: "IL",
            postalCode: "62701",
            pickupHours,
          },
        }),
        prisma.pickupLocation.create({
          data: {
            producerId: producer.id,
            label: `Loc B ${suffix}`,
            streetAddress: "2 B St",
            city: "Springfield",
            state: "IL",
            postalCode: "62702",
            pickupHours,
          },
        }),
      ]);

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `Roving cap ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
          channels: {
            create: [
              {
                channel: "buy_now",
                enabled: true,
                config: { price_cents: 800 },
              },
            ],
          },
        },
      });
      productId = product.id;

      const { createRovingMultiBatches } = await import(
        "../src/lib/batch/roving-capacity-group"
      );
      const created = await createRovingMultiBatches(producer.id, {
        productId,
        mode: "made_to_order",
        capacitySharing: true,
        locationIds: [locationA.id, locationB.id],
        closePattern: "60d_after_open",
        leadTimeDays: 0,
        maxUnitsPerPickupDay: 2,
        maxPickupDaysAhead: 30,
      });

      creationEventId = created.creationEventId!;
      offeringAId = created.created.find(
        (b) => b.pickupLocationId === locationA.id,
      )!.id;
      offeringBId = created.created.find(
        (b) => b.pickupLocationId === locationB.id,
      )!.id;

      const now = new Date();
      const openAt = new Date(now.getTime() - 3_600_000);
      const closeAt = new Date(now.getTime() + 60 * 86_400_000);
      await prisma.batch.updateMany({
        where: { creationEventId },
        data: { status: BatchStatus.open, openAt, closeAt, readyAt: closeAt },
      });

      const { loadMtoEligiblePickupDatesByOfferingId } = await import(
        "../src/lib/batch/mto-eligible-pickup-dates-service"
      );
      const eligible = await loadMtoEligiblePickupDatesByOfferingId(
        offeringAId,
        1,
        now,
      );
      if (eligible.kind !== "ok" || !eligible.data.defaultDate) {
        throw new Error("Fixture: no eligible pickup date");
      }
      pickupLocalDate = eligible.data.defaultDate;
    });

    afterAll(async () => {
      await prisma.batch.deleteMany({ where: { productId } }).catch(() => {});
      await prisma.batchCapacityPool
        .deleteMany({ where: { creationEventId } })
        .catch(() => {});
      await prisma.product.delete({ where: { id: productId } }).catch(() => {});
      await prisma.person
        .deleteMany({ where: { email: { contains: suffix } } })
        .catch(() => {});
      await prisma.$disconnect();
    });

    it("eligible dates at location B reflect group remaining after location A order", async () => {
      const { loadMtoEligiblePickupDatesByOfferingId } = await import(
        "../src/lib/batch/mto-eligible-pickup-dates-service"
      );

      await createMemberProductOrder(memberId, {
        batchId: offeringAId,
        productId,
        offeringBatchId: offeringAId,
        pickupLocalDate,
        quantity: 1,
        fulfillmentMethod: FulfillmentKind.pickup,
        paymentPreference: PaymentPref.cash,
        saleChannel: SaleChannel.buy_now,
      });

      const atB = await loadMtoEligiblePickupDatesByOfferingId(offeringBId, 2);
      expect(atB.kind).toBe("ok");
      if (atB.kind !== "ok") return;

      const dayAtB = atB.data.eligibleDates.find(
        (e) => e.date === pickupLocalDate,
      );
      expect(dayAtB).toBeUndefined();
      expect(atB.data.disabledReasons[pickupLocalDate]).toBe("day_cap_full");

      const atBQty1 = await loadMtoEligiblePickupDatesByOfferingId(
        offeringBId,
        1,
      );
      expect(atBQty1.kind).toBe("ok");
      if (atBQty1.kind === "ok") {
        const remaining = atBQty1.data.eligibleDates.find(
          (e) => e.date === pickupLocalDate,
        );
        expect(remaining?.remainingUnits).toBe(1);
      }
    });

    it("rejects location B qty 2 on same date when only one group slot remains", async () => {
      await prisma.mtoCapacityGroupDayCap.deleteMany({
        where: { creationEventId },
      });
      await prisma.mtoOfferingDayCap.deleteMany({
        where: {
          offeringBatch: { creationEventId },
        },
      });
      await prisma.order.deleteMany({
        where: { batch: { creationEventId } },
      });
      await prisma.batch.deleteMany({
        where: {
          creationEventId,
          sourceOfferingBatchId: { not: null },
        },
      });

      await createMemberProductOrder(memberId, {
        batchId: offeringAId,
        productId,
        offeringBatchId: offeringAId,
        pickupLocalDate,
        quantity: 1,
        fulfillmentMethod: FulfillmentKind.pickup,
        paymentPreference: PaymentPref.cash,
        saleChannel: SaleChannel.buy_now,
      });

      await expect(
        createMemberProductOrder(memberId, {
          batchId: offeringBId,
          productId,
          offeringBatchId: offeringBId,
          pickupLocalDate,
          quantity: 2,
          fulfillmentMethod: FulfillmentKind.pickup,
          paymentPreference: PaymentPref.cash,
          saleChannel: SaleChannel.buy_now,
        }),
      ).rejects.toMatchObject({
        status: 422,
        details: expect.objectContaining({
          code: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
        }),
      });

      const cap = await prisma.mtoCapacityGroupDayCap.findFirst({
        where: {
          creationEventId,
          pickupLocalDate: new Date(`${pickupLocalDate}T00:00:00.000Z`),
        },
      });
      expect(cap?.committedUnits).toBe(1);
    });

    it("allows only one of two concurrent cross-location orders for last group slot", async () => {
      await prisma.mtoCapacityGroupDayCap.deleteMany({
        where: { creationEventId },
      });
      await prisma.order.deleteMany({
        where: { batch: { creationEventId } },
      });
      await prisma.batch.deleteMany({
        where: {
          creationEventId,
          sourceOfferingBatchId: { not: null },
        },
      });

      await prisma.batchCapacityPool.update({
        where: { creationEventId },
        data: { maxUnitsPerPickupDay: 1 },
      });

      const base = {
        productId,
        pickupLocalDate,
        quantity: 1,
        fulfillmentMethod: FulfillmentKind.pickup,
        paymentPreference: PaymentPref.cash,
        saleChannel: SaleChannel.buy_now,
      } as const;

      const results = await Promise.allSettled([
        createMemberProductOrder(memberId, {
          ...base,
          batchId: offeringAId,
          offeringBatchId: offeringAId,
        }),
        createMemberProductOrder(memberId, {
          ...base,
          batchId: offeringBId,
          offeringBatchId: offeringBId,
        }),
      ]);

      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    });
  },
);