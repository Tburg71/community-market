/**
 * MTO: member cancel then reorder same pickup date (day cap + unique order row).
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
import { cancelMemberOrder } from "../src/lib/order/order-cancel";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("MTO cancel then reorder (integration)", () => {
  const prisma = new PrismaClient();
  const suffix = randomBytes(4).toString("hex");
  let offeringId: string;
  let productId: string;
  let memberId: string;
  let pickupLocalDate: string;

  beforeAll(async () => {
    const now = new Date();
    const openAt = new Date(now.getTime() - 60 * 60 * 1000);
    const closeAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const producer = await prisma.person.create({
      data: {
        email: `mto-reorder-producer-${suffix}@integration.test`,
        passwordHash: "integration-test-not-a-real-hash",
        displayName: "Producer",
        phoneE164: `+1555321${suffix.slice(0, 4)}`,
        roles: {
          create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
        },
        producerPlan: { create: {} },
      },
    });

    const member = await prisma.person.create({
      data: {
        email: `mto-reorder-member-${suffix}@integration.test`,
        passwordHash: "integration-test-not-a-real-hash",
        displayName: "Member",
        phoneE164: `+1555432${suffix.slice(0, 4)}`,
        roles: { create: [{ role: RoleKind.member }] },
      },
    });
    memberId = member.id;

    const pickup = await prisma.pickupLocation.create({
      data: {
        producerId: producer.id,
        label: "Reorder pickup",
        streetAddress: "9 Test Rd",
        city: "Jasper",
        state: "AL",
        postalCode: "35501",
        pickupHours: [
          {
            day_of_week: "tuesday",
            start_time: "09:00",
            end_time: "12:00",
          },
        ],
      },
    });

    const product = await prisma.product.create({
      data: {
        producerId: producer.id,
        name: `MTO reorder ${suffix}`,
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
        creationEventId: `mto-reorder-${suffix}`,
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
    await prisma.order
      .deleteMany({
        where: { memberId },
      })
      .catch(() => {});
    await prisma.batch.deleteMany({ where: { productId } }).catch(() => {});
    await prisma.product.delete({ where: { id: productId } }).catch(() => {});
    await prisma.person
      .deleteMany({
        where: { email: { contains: suffix } },
      })
      .catch(() => {});
    await prisma.$disconnect();
  });

  const orderBody = () =>
    ({
      batchId: offeringId,
      productId,
      offeringBatchId: offeringId,
      pickupLocalDate,
      quantity: 1,
      fulfillmentMethod: FulfillmentKind.pickup,
      paymentPreference: PaymentPref.cash,
      saleChannel: SaleChannel.buy_now,
    }) as const;

  it("releases day cap and allows reorder on the same pickup date", async () => {
    const first = await createMemberProductOrder(memberId, orderBody());
    const capAfterFirst = await prisma.mtoOfferingDayCap.findFirst({
      where: {
        offeringBatchId: offeringId,
        pickupLocalDate: new Date(`${pickupLocalDate}T00:00:00.000Z`),
      },
    });
    expect(capAfterFirst?.committedUnits).toBe(1);

    await cancelMemberOrder(memberId, first.orderId);

    const capAfterCancel = await prisma.mtoOfferingDayCap.findFirst({
      where: {
        offeringBatchId: offeringId,
        pickupLocalDate: new Date(`${pickupLocalDate}T00:00:00.000Z`),
      },
    });
    expect(capAfterCancel?.committedUnits).toBe(0);

    const second = await createMemberProductOrder(memberId, orderBody());
    expect(second.orderId).toBe(first.orderId);

    const ordersOnSlice = await prisma.order.count({
      where: {
        memberId,
        batch: { sourceOfferingBatchId: offeringId },
      },
    });
    expect(ordersOnSlice).toBe(1);

    const capAfterSecond = await prisma.mtoOfferingDayCap.findFirst({
      where: {
        offeringBatchId: offeringId,
        pickupLocalDate: new Date(`${pickupLocalDate}T00:00:00.000Z`),
      },
    });
    expect(capAfterSecond?.committedUnits).toBe(1);
  });
});