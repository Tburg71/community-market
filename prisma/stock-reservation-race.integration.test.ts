/**
 * PostgreSQL integration tests for batch stock reservation row locking (UC-SC-96).
 *
 * Complements the in-memory mutex tests in src/lib/batch/stock-reservation.test.ts
 * by exercising real `SELECT … FOR UPDATE` behavior on Postgres.
 *
 * CI: The default `verify` job runs `npm run test` without DATABASE_URL, so these
 * tests are skipped there. The `verify-postgres` job runs them against Postgres 16. The Lighthouse job has Postgres but only runs
 * prisma/demo-seed.test.ts explicitly.
 *
 * Run locally (requires Postgres 16+ and applied migrations):
 *
 *   export DATABASE_URL='postgresql://USER:PASS@localhost:5432/community_market'
 *   export DATABASE_URL_UNPOOLED="$DATABASE_URL"
 *   npx prisma migrate deploy
 *   npm run test -- prisma/stock-reservation-race.integration.test.ts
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

import {
  BatchStockError,
  reserveBatchStock,
} from "../src/lib/batch/stock-reservation";
import { BATCH_SOLD_OUT_MESSAGE } from "../src/lib/batch/types";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "reserveBatchStock Postgres concurrency (UC-SC-96)",
  () => {
    const prisma = new PrismaClient();
    const suffix = randomBytes(4).toString("hex");
    let batchId: string;
    let producerId: string;

    beforeAll(async () => {
      const now = Date.now();
      const openAt = new Date(now - 60 * 60 * 1000);
      const closeAt = new Date(now + 7 * 24 * 60 * 60 * 1000);
      const readyAt = new Date(closeAt.getTime() + 2 * 60 * 60 * 1000);
      const pickupStart = new Date(now + 8 * 24 * 60 * 60 * 1000);
      pickupStart.setUTCHours(16, 0, 0, 0);
      const pickupEnd = new Date(pickupStart.getTime() + 2 * 60 * 60 * 1000);

      const producer = await prisma.person.create({
        data: {
          email: `stock-race-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Stock race fixture",
          phoneE164: `+1555555${suffix.slice(0, 4)}`,
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });
      producerId = producer.id;

      const pickup = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Race test pickup",
          streetAddress: "1 Test Ln",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
          pickupHours: [{ day: "saturday", start: "09:00", end: "12:00" }],
        },
      });

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `Stock race product ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
        },
      });

      const batch = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId: `stock-race-${suffix}`,
          pickupLocationId: pickup.id,
          mode: BatchMode.batch,
          productionQuantity: 1,
          availableQuantity: 1,
          openAt,
          closeAt,
          readyAt,
          effectivePickupWindow: {
            start_ts: pickupStart.toISOString(),
            end_ts: pickupEnd.toISOString(),
            day_of_week: "saturday",
          },
          status: BatchStatus.open,
        },
      });
      batchId = batch.id;
    });

    afterAll(async () => {
      await prisma.person.delete({ where: { id: producerId } }).catch(() => {
        /* fixture may already be gone */
      });
      await prisma.$disconnect();
    });

    async function resetLastSlot() {
      await prisma.batch.update({
        where: { id: batchId },
        data: { availableQuantity: 1 },
      });
    }

    it("allows only one of two concurrent reservations for the last available unit", async () => {
      await resetLastSlot();

      const results = await Promise.allSettled([
        prisma.$transaction((tx) =>
          reserveBatchStock(tx, { batchId, quantity: 1 }),
        ),
        prisma.$transaction((tx) =>
          reserveBatchStock(tx, { batchId, quantity: 1 }),
        ),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const failure = rejected[0];
      expect(failure.status).toBe("rejected");
      if (failure.status === "rejected") {
        expect(failure.reason).toBeInstanceOf(BatchStockError);
        expect(failure.reason).toMatchObject({
          message: BATCH_SOLD_OUT_MESSAGE,
          status: 409,
        });
      }

      const row = await prisma.batch.findUniqueOrThrow({ where: { id: batchId } });
      expect(row.availableQuantity).toBe(0);
    });
  },
);

describe.skipIf(!hasDatabase)(
  "reserveBatchStock capacity pool concurrency (UC-SC-138)",
  () => {
    const prisma = new PrismaClient();
    const suffix = randomBytes(4).toString("hex");
    let batchIdA: string;
    let batchIdB: string;
    let creationEventId: string;
    let producerId: string;

    beforeAll(async () => {
      const now = Date.now();
      const openAt = new Date(now - 60 * 60 * 1000);
      const closeAt = new Date(now + 7 * 24 * 60 * 60 * 1000);
      const readyAt = new Date(closeAt.getTime() + 2 * 60 * 60 * 1000);
      const pickupStart = new Date(now + 8 * 24 * 60 * 60 * 1000);
      pickupStart.setUTCHours(16, 0, 0, 0);
      const pickupEnd = new Date(pickupStart.getTime() + 2 * 60 * 60 * 1000);

      creationEventId = `pool-race-${suffix}`;

      const producer = await prisma.person.create({
        data: {
          email: `pool-race-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Pool race fixture",
          phoneE164: `+1555666${suffix.slice(0, 4)}`,
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });
      producerId = producer.id;

      const pickupA = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Pool A",
          streetAddress: "1 Test Ln",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
          pickupHours: [{ day: "saturday", start: "09:00", end: "12:00" }],
        },
      });

      const pickupB = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Pool B",
          streetAddress: "2 Test Ln",
          city: "Springfield",
          state: "IL",
          postalCode: "62705",
          pickupHours: [{ day: "saturday", start: "09:00", end: "12:00" }],
        },
      });

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `Pool race product ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
        },
      });

      await prisma.batchCapacityPool.create({
        data: {
          creationEventId,
          productionQuantity: 1,
          availableQuantity: 1,
        },
      });

      const window = {
        start_ts: pickupStart.toISOString(),
        end_ts: pickupEnd.toISOString(),
        day_of_week: "saturday",
      };

      const batchA = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId,
          pickupLocationId: pickupA.id,
          mode: BatchMode.batch,
          productionQuantity: null,
          availableQuantity: null,
          openAt,
          closeAt,
          readyAt,
          effectivePickupWindow: window,
          status: BatchStatus.open,
        },
      });
      batchIdA = batchA.id;

      const batchB = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId,
          pickupLocationId: pickupB.id,
          mode: BatchMode.batch,
          productionQuantity: null,
          availableQuantity: null,
          openAt,
          closeAt,
          readyAt,
          effectivePickupWindow: window,
          status: BatchStatus.open,
        },
      });
      batchIdB = batchB.id;
    });

    afterAll(async () => {
      await prisma.person.delete({ where: { id: producerId } }).catch(() => {});
      await prisma.$disconnect();
    });

    async function resetPool() {
      await prisma.batchCapacityPool.update({
        where: { creationEventId },
        data: { availableQuantity: 1 },
      });
    }

    it("allows only one reservation across two rows sharing a pool", async () => {
      await resetPool();

      const results = await Promise.allSettled([
        prisma.$transaction((tx) =>
          reserveBatchStock(tx, { batchId: batchIdA, quantity: 1 }),
        ),
        prisma.$transaction((tx) =>
          reserveBatchStock(tx, { batchId: batchIdB, quantity: 1 }),
        ),
      ]);

      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);

      const pool = await prisma.batchCapacityPool.findUniqueOrThrow({
        where: { creationEventId },
      });
      expect(pool.availableQuantity).toBe(0);
    });
  },
);