/**
 * Regression: roving MTO must persist leadTimeDays on each offering Batch so
 * member product detail and eligible-pickup APIs stay buyable (not not_found).
 *
 * Requires DATABASE_URL (see CI postgres service).
 */
import { randomBytes } from "node:crypto";

import {
  BatchMode,
  BatchStatus,
  ProductGrouping,
  ProductStatus,
  RoleKind,
  SizeUnit,
} from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Roving MTO member purchase regression", () => {
  const prisma = new PrismaClient();
  const suffix = randomBytes(4).toString("hex");
  let producerId: string;
  let memberId: string;
  let productId: string;
  let locationAId: string;
  let locationBId: string;
  let creationEventId: string;
  let offeringBatchIds: string[] = [];

  const pickupHours = [
    {
      day_of_week: "saturday" as const,
      start_time: "09:00",
      end_time: "12:00",
    },
    {
      day_of_week: "sunday" as const,
      start_time: "09:00",
      end_time: "12:00",
    },
  ];

  beforeAll(async () => {
    const producer = await prisma.person.create({
      data: {
        email: `roving-mto-producer-${suffix}@integration.test`,
        passwordHash: "integration-test-not-a-real-hash",
        displayName: "Roving MTO producer",
        phoneE164: `+1555300${suffix.slice(0, 4)}`,
        roles: {
          create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
        },
        producerPlan: { create: {} },
      },
    });
    producerId = producer.id;

    const member = await prisma.person.create({
      data: {
        email: `roving-mto-member-${suffix}@integration.test`,
        passwordHash: "integration-test-not-a-real-hash",
        displayName: "Member",
        phoneE164: `+1555311${suffix.slice(0, 4)}`,
        postalCode: "62704",
        roles: { create: [{ role: RoleKind.member }] },
      },
    });
    memberId = member.id;

    const [locationA, locationB] = await Promise.all([
      prisma.pickupLocation.create({
        data: {
          producerId,
          label: `North ${suffix}`,
          streetAddress: "1 North St",
          city: "Northville",
          state: "IL",
          postalCode: "62701",
          pickupHours,
        },
      }),
      prisma.pickupLocation.create({
        data: {
          producerId,
          label: `South ${suffix}`,
          streetAddress: "2 South St",
          city: "Southville",
          state: "IL",
          postalCode: "62702",
          pickupHours,
        },
      }),
    ]);
    locationAId = locationA.id;
    locationBId = locationB.id;

    const product = await prisma.product.create({
      data: {
        producerId,
        name: `Roving MTO ${suffix}`,
        grouping: ProductGrouping.food,
        sizeValue: 1,
        sizeUnit: SizeUnit.lb,
        status: ProductStatus.active,
        channels: {
          create: [
            {
              channel: "buy_now",
              enabled: true,
              config: { price_cents: 1200 },
            },
          ],
        },
      },
    });
    productId = product.id;

    const { createRovingMultiBatches } = await import(
      "../src/lib/batch/roving-capacity-group"
    );
    const created = await createRovingMultiBatches(producerId, {
      productId,
      mode: "made_to_order",
      capacitySharing: true,
      locationIds: [locationAId, locationBId],
      closePattern: "60d_after_open",
      leadTimeDays: 2,
      maxUnitsPerPickupDay: 6,
      maxPickupDaysAhead: 21,
    });

    expect(created.creationEventId).toBeTruthy();
    creationEventId = created.creationEventId!;
    offeringBatchIds = created.created.map((b) => b.id);
    expect(offeringBatchIds).toHaveLength(2);

    // Create API schedules listing open in the future; open batches for member-path tests.
    const listingNow = new Date();
    const openAt = new Date(listingNow.getTime() - 3_600_000);
    const closeAt = new Date(listingNow.getTime() + 60 * 86_400_000);
    await prisma.batch.updateMany({
      where: { creationEventId },
      data: {
        status: BatchStatus.open,
        openAt,
        closeAt,
        readyAt: closeAt,
      },
    });
  });

  afterAll(async () => {
    if (productId) {
      await prisma.batch
        .deleteMany({ where: { productId } })
        .catch(() => undefined);
      await prisma.batchCapacityPool
        .deleteMany({ where: { creationEventId } })
        .catch(() => undefined);
      await prisma.product.delete({ where: { id: productId } }).catch(() => undefined);
    }
    await prisma.pickupLocation
      .deleteMany({
        where: { id: { in: [locationAId, locationBId].filter(Boolean) } },
      })
      .catch(() => undefined);
    await prisma.person
      .deleteMany({
        where: { email: { contains: suffix } },
      })
      .catch(() => undefined);
    await prisma.$disconnect();
  });

  it("persists leadTimeDays and caps on each roving offering Batch row", async () => {
    const rows = await prisma.batch.findMany({
      where: { creationEventId },
      orderBy: { pickupLocationId: "asc" },
    });
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.mode).toBe(BatchMode.made_to_order);
      expect(row.leadTimeDays).toBe(2);
      expect(row.maxUnitsPerPickupDay).toBe(6);
      expect(row.maxPickupDaysAhead).toBe(21);
      expect(row.sourceOfferingBatchId).toBeNull();
    }

    const pool = await prisma.batchCapacityPool.findUnique({
      where: { creationEventId },
    });
    expect(pool?.leadTimeDays).toBe(2);
    expect(pool?.maxUnitsPerPickupDay).toBe(6);
    expect(pool?.maxPickupDaysAhead).toBe(21);
  });

  it("loadMemberProductDetail returns buyable mtoOfferings (no empty listing)", async () => {
    const { loadMemberProductDetail } = await import(
      "../src/lib/member/product-detail-service"
    );
    const detail = await loadMemberProductDetail(memberId, productId);
    expect(detail).not.toBeNull();
    expect(detail!.batches).toHaveLength(0);
    expect(detail!.mtoOfferings).toHaveLength(2);
    expect(detail!.mtoOffering).not.toBeNull();
    for (const offering of detail!.mtoOfferings) {
      expect(offering.leadTimeDays).toBe(2);
      expect(offering.acceptingOrders).toBe(true);
      expect(offering.soldOut).toBe(false);
      expect(offering.orderingClosed).toBe(false);
    }
    const locationLabels = detail!.mtoOfferings.map((o) => o.locationLabel);
    expect(locationLabels.some((l) => l.includes("North"))).toBe(true);
    expect(locationLabels.some((l) => l.includes("South"))).toBe(true);
  });

  it("loadMtoEligiblePickupDatesByOfferingId succeeds for each roving offering", async () => {
    const { loadMtoEligiblePickupDatesByOfferingId } = await import(
      "../src/lib/batch/mto-eligible-pickup-dates-service"
    );
    for (const offeringBatchId of offeringBatchIds) {
      const result = await loadMtoEligiblePickupDatesByOfferingId(
        offeringBatchId,
        1,
      );
      expect(result.kind).toBe("ok");
      if (result.kind === "ok") {
        expect(result.data.offeringBatchId).toBe(offeringBatchId);
        expect(result.data.defaultDate).toBeTruthy();
        expect(result.data.eligibleDates.length).toBeGreaterThan(0);
      }
    }
  });
});