/**
 * PostgreSQL integration: concurrent MTO orders for last day-cap unit (UC-SC-137).
 *
 * Run with DATABASE_URL like stock-reservation-race.integration.test.ts.
 */
import { randomBytes } from "node:crypto";

import {
  BatchMode,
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
import { OrderServiceError } from "../src/lib/order/order-errors";
import { MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE } from "../src/lib/order/mto-errors";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "MTO day cap Postgres concurrency (UC-SC-137)",
  () => {
    const prisma = new PrismaClient();
    const suffix = randomBytes(4).toString("hex");
    let offeringId: string;
    let productId: string;
    let memberAId: string;
    let memberBId: string;
    let pickupLocalDate: string;

    beforeAll(async () => {
      const now = new Date();
      const openAt = new Date(now.getTime() - 60 * 60 * 1000);
      const closeAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      const producer = await prisma.person.create({
        data: {
          email: `mto-cap-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "MTO cap fixture",
          phoneE164: `+1555666${suffix.slice(0, 4)}`,
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });

      const memberA = await prisma.person.create({
        data: {
          email: `mto-cap-a-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Member A",
          phoneE164: `+1555777${suffix.slice(0, 4)}`,
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      memberAId = memberA.id;

      const memberB = await prisma.person.create({
        data: {
          email: `mto-cap-b-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Member B",
          phoneE164: `+1555888${suffix.slice(0, 4)}`,
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      memberBId = memberB.id;

      const pickup = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "MTO cap pickup",
          streetAddress: "9 Test Rd",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
          pickupHours: [
            {
              day_of_week: "saturday",
              start_time: "09:00",
              end_time: "12:00",
            },
          ],
        },
      });

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `MTO cap product ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
          channels: {
            create: [
              {
                channel: "buy_now",
                enabled: true,
                config: { price_cents: 500 },
              },
            ],
          },
        },
      });
      productId = product.id;

      const offering = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId: `mto-cap-${suffix}`,
          pickupLocationId: pickup.id,
          mode: BatchMode.made_to_order,
          leadTimeDays: 0,
          maxUnitsPerPickupDay: 1,
          availableQuantity: null,
          openAt,
          closeAt,
          readyAt: closeAt,
          effectivePickupWindow: null,
          status: BatchStatus.open,
        },
      });
      offeringId = offering.id;

      const { loadMtoEligiblePickupDatesByOfferingId } = await import(
        "../src/lib/batch/mto-eligible-pickup-dates-service"
      );
      const eligible = await loadMtoEligiblePickupDatesByOfferingId(
        offeringId,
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
      await prisma.product.delete({ where: { id: productId } }).catch(() => {});
      await prisma.person
        .deleteMany({
          where: {
            email: {
              contains: suffix,
            },
          },
        })
        .catch(() => {});
      await prisma.$disconnect();
    });

    async function resetDayCap() {
      await prisma.mtoOfferingDayCap.deleteMany({
        where: { offeringBatchId: offeringId },
      });
      await prisma.order.deleteMany({
        where: { batch: { sourceOfferingBatchId: offeringId } },
      });
      await prisma.batch.deleteMany({
        where: { sourceOfferingBatchId: offeringId },
      });
    }

    it("allows only one of two concurrent orders for the last day-cap unit", async () => {
      await resetDayCap();

      const body = {
        batchId: offeringId,
        productId,
        offeringBatchId: offeringId,
        pickupLocalDate,
        quantity: 1,
        fulfillmentMethod: FulfillmentKind.pickup,
        paymentPreference: PaymentPref.cash,
        saleChannel: SaleChannel.buy_now,
      } as const;

      const results = await Promise.allSettled([
        createMemberProductOrder(memberAId, body),
        createMemberProductOrder(memberBId, body),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const failure = rejected[0];
      expect(failure.status).toBe("rejected");
      if (failure.status === "rejected") {
        expect(failure.reason).toBeInstanceOf(OrderServiceError);
        expect(failure.reason).toMatchObject({
          status: 422,
          details: expect.objectContaining({
            code: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
          }),
        });
      }

      const capRow = await prisma.mtoOfferingDayCap.findFirst({
        where: {
          offeringBatchId: offeringId,
          pickupLocalDate: new Date(`${pickupLocalDate}T00:00:00.000Z`),
        },
      });
      expect(capRow?.committedUnits).toBe(1);
    });

    it("rejects a second order when remaining day capacity is less than requested qty", async () => {
      await resetDayCap();
      await prisma.batch.update({
        where: { id: offeringId },
        data: { maxUnitsPerPickupDay: 2 },
      });

      const baseBody = {
        batchId: offeringId,
        productId,
        offeringBatchId: offeringId,
        pickupLocalDate,
        fulfillmentMethod: FulfillmentKind.pickup,
        paymentPreference: PaymentPref.cash,
        saleChannel: SaleChannel.buy_now,
      } as const;

      await createMemberProductOrder(memberAId, {
        ...baseBody,
        quantity: 1,
      });

      await expect(
        createMemberProductOrder(memberBId, {
          ...baseBody,
          quantity: 2,
        }),
      ).rejects.toMatchObject({
        status: 422,
        details: expect.objectContaining({
          code: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
        }),
      });

      const capRow = await prisma.mtoOfferingDayCap.findFirst({
        where: {
          offeringBatchId: offeringId,
          pickupLocalDate: new Date(`${pickupLocalDate}T00:00:00.000Z`),
        },
      });
      expect(capRow?.committedUnits).toBe(1);
    });
  },
);