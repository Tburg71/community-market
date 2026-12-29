/**
 * PostgreSQL integration tests for concurrency row locking (UC-SC-97, 99, 100, 101).
 *
 * Complements in-memory / validation-only unit tests by exercising real transactions
 * and `SELECT … FOR UPDATE` on Postgres.
 *
 * CI: The default `verify` job runs `npm run test` without DATABASE_URL, so these
 * tests are skipped there. The `verify-postgres` job runs them against Postgres 16.
 *
 * Run locally (requires Postgres 16+ and applied migrations):
 *
 *   export DATABASE_URL='postgresql://USER:PASS@localhost:5432/community_market'
 *   export DATABASE_URL_UNPOOLED="$DATABASE_URL"
 *   npx prisma migrate deploy
 *   npm run test -- prisma/concurrency.integration.test.ts
 */
import { createHash, randomBytes } from "node:crypto";

import {
  AuctionStatus,
  BatchMode,
  BatchStatus,
  BidStatus,
  PaymentPref,
  ProductChannelKind,
  ProductGrouping,
  ProductStatus,
  RoleKind,
  SizeUnit,
} from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { confirmAuctionWin } from "../src/lib/auction/confirm-win";
import { AuctionServiceError } from "../src/lib/auction/errors";
import { BID_CONFIRM_ALREADY_MESSAGE } from "../src/lib/auction/types";
import { placeMemberBid } from "../src/lib/bid/service";
import { BidServiceError } from "../src/lib/bid/errors";
import { joinProductQueue } from "../src/lib/queue/join";
import { promoteQueueEntriesForBatch } from "../src/lib/queue/promotion";

const hasDatabase = Boolean(process.env.DATABASE_URL);

/** Deterministic unique E.164 from a fixture key (avoids phone_e164 collisions across scenarios). */
function integrationTestPhone(uniqueKey: string): string {
  const hex = createHash("sha256").update(uniqueKey).digest("hex");
  let digits = "";
  for (let i = 0; i < hex.length && digits.length < 10; i++) {
    const ch = hex[i]!;
    digits +=
      ch >= "0" && ch <= "9" ? ch : String(parseInt(ch, 16) % 10);
  }
  while (digits.length < 10) {
    digits += "0";
  }
  return `+1${digits}`;
}

function batchSchedule(now = Date.now()) {
  const openAt = new Date(now - 60 * 60 * 1000);
  const closeAt = new Date(now + 7 * 24 * 60 * 60 * 1000);
  const readyAt = new Date(closeAt.getTime() + 2 * 60 * 60 * 1000);
  const pickupStart = new Date(now + 8 * 24 * 60 * 60 * 1000);
  pickupStart.setUTCHours(16, 0, 0, 0);
  const pickupEnd = new Date(pickupStart.getTime() + 2 * 60 * 60 * 1000);
  const effectivePickupWindow = {
    start_ts: pickupStart.toISOString(),
    end_ts: pickupEnd.toISOString(),
    day_of_week: "saturday",
  };
  return { openAt, closeAt, readyAt, effectivePickupWindow };
}

describe.sequential.skipIf(!hasDatabase)("PostgreSQL concurrency integration", () => {
  const prisma = new PrismaClient();
  const suiteSuffix = randomBytes(4).toString("hex");

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("queue promotion under concurrent jobs (UC-SC-97)", () => {
    const suffix = `${suiteSuffix}-97`;
    let batchId: string;
    let productId: string;
    let producerId: string;
    let memberAId: string;
    let memberBId: string;

    beforeAll(async () => {
      const { openAt, closeAt, readyAt, effectivePickupWindow } =
        batchSchedule();

      const producer = await prisma.person.create({
        data: {
          email: `conc-97-producer-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Promo race producer",
          phoneE164: integrationTestPhone(`conc-97-producer-${suffix}`),
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });
      producerId = producer.id;

      const memberA = await prisma.person.create({
        data: {
          email: `conc-97-a-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Queue A",
          phoneE164: integrationTestPhone(`conc-97-a-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      memberAId = memberA.id;

      const memberB = await prisma.person.create({
        data: {
          email: `conc-97-b-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Queue B",
          phoneE164: integrationTestPhone(`conc-97-b-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      memberBId = memberB.id;

      const pickup = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Promo race pickup",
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
          name: `Promo race product ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
          channels: {
            create: {
              channel: ProductChannelKind.buy_now,
              enabled: true,
              config: { price_cents: 800 },
            },
          },
        },
      });
      productId = product.id;

      const batch = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId: `conc-97-${suffix}`,
          pickupLocationId: pickup.id,
          mode: BatchMode.batch,
          productionQuantity: 1,
          availableQuantity: 1,
          openAt,
          closeAt,
          readyAt,
          effectivePickupWindow,
          status: BatchStatus.open,
        },
      });
      batchId = batch.id;

      await prisma.queueEntry.createMany({
        data: [
          {
            memberId: memberAId,
            productId: product.id,
            quantity: 1,
            position: 1,
            status: "waiting",
          },
          {
            memberId: memberBId,
            productId: product.id,
            quantity: 1,
            position: 2,
            status: "waiting",
          },
        ],
      });
    });

    afterAll(async () => {
      await prisma.person
        .deleteMany({
          where: {
            id: { in: [producerId, memberAId, memberBId] },
          },
        })
        .catch(() => {
          /* fixture may already be gone */
        });
    });

    it("promotes at most one queue entry when two promotion jobs run in parallel", async () => {
      const [runA, runB] = await Promise.all([
        promoteQueueEntriesForBatch(batchId),
        promoteQueueEntriesForBatch(batchId),
      ]);

      expect(runA.promoted + runB.promoted).toBe(1);

      const orders = await prisma.order.count({
        where: { batchId, saleChannel: "queue" },
      });
      expect(orders).toBe(1);

      const fulfilled = await prisma.queueEntry.count({
        where: { productId, status: "fulfilled" },
      });
      const waiting = await prisma.queueEntry.count({
        where: { productId, status: "waiting" },
      });
      expect(fulfilled).toBe(1);
      expect(waiting).toBe(1);

      const batch = await prisma.batch.findUniqueOrThrow({ where: { id: batchId } });
      expect(batch.availableQuantity).toBe(0);
    });
  });

  describe("bid placement race (UC-SC-99)", () => {
    const suffix = `${suiteSuffix}-99`;
    let auctionId: string;
    let bidderOneId: string;
    let bidderTwoId: string;
    let producerId: string;

    beforeAll(async () => {
      const now = Date.now();
      const { openAt, closeAt, readyAt, effectivePickupWindow } =
        batchSchedule(now);

      const producer = await prisma.person.create({
        data: {
          email: `conc-99-producer-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Bid race producer",
          phoneE164: integrationTestPhone(`conc-99-producer-${suffix}`),
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });
      producerId = producer.id;

      const bidderOne = await prisma.person.create({
        data: {
          email: `conc-99-1-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Bidder one",
          phoneE164: integrationTestPhone(`conc-99-1-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      bidderOneId = bidderOne.id;

      const bidderTwo = await prisma.person.create({
        data: {
          email: `conc-99-2-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Bidder two",
          phoneE164: integrationTestPhone(`conc-99-2-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      bidderTwoId = bidderTwo.id;

      const seedBidder = await prisma.person.create({
        data: {
          email: `conc-99-seed-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Seed bidder",
          phoneE164: integrationTestPhone(`conc-99-seed-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });

      const pickup = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Bid race pickup",
          streetAddress: "2 Test Ln",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
          pickupHours: [{ day: "saturday", start: "09:00", end: "12:00" }],
        },
      });

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `Bid race product ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
        },
      });

      const batch = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId: `conc-99-${suffix}`,
          pickupLocationId: pickup.id,
          mode: BatchMode.batch,
          productionQuantity: 5,
          availableQuantity: 5,
          openAt,
          closeAt,
          readyAt,
          effectivePickupWindow,
          status: BatchStatus.open,
        },
      });

      const auction = await prisma.auction.create({
        data: {
          batchId: batch.id,
          quantity: 1,
          reserveCents: null,
          startsAt: openAt,
          endsAt: closeAt,
          status: AuctionStatus.open,
        },
      });
      auctionId = auction.id;

      await prisma.bid.create({
        data: {
          auctionId: auction.id,
          memberId: seedBidder.id,
          amountCents: 1000,
          status: BidStatus.active,
        },
      });
    });

    afterAll(async () => {
      await prisma.person
        .delete({ where: { id: producerId } })
        .catch(() => {
          /* fixture may already be gone */
        });
    });

    it("rejects one of two concurrent bids at the same amount after the high moves", async () => {
      const bidAmountCents = 1100;
      const results = await Promise.allSettled([
        placeMemberBid(bidderOneId, {
          auctionId,
          amountCents: bidAmountCents,
        }),
        placeMemberBid(bidderTwoId, {
          auctionId,
          amountCents: bidAmountCents,
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const failure = rejected[0];
      expect(failure.status).toBe("rejected");
      if (failure.status === "rejected") {
        expect(failure.reason).toBeInstanceOf(BidServiceError);
        expect(failure.reason).toMatchObject({ status: 409 });
        expect(String(failure.reason.message)).toMatch(/Someone placed a higher bid/);
      }

      const highBids = await prisma.bid.findMany({
        where: {
          auctionId,
          amountCents: bidAmountCents,
          status: BidStatus.active,
        },
      });
      expect(highBids).toHaveLength(1);
    });
  });

  describe("concurrent queue joins (UC-SC-100)", () => {
    const suffix = `${suiteSuffix}-100`;
    let productId: string;
    let memberOneId: string;
    let memberTwoId: string;
    let producerId: string;

    beforeAll(async () => {
      const { openAt, closeAt, readyAt, effectivePickupWindow } =
        batchSchedule();

      const producer = await prisma.person.create({
        data: {
          email: `conc-100-producer-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Queue join producer",
          phoneE164: integrationTestPhone(`conc-100-producer-${suffix}`),
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });
      producerId = producer.id;

      const memberOne = await prisma.person.create({
        data: {
          email: `conc-100-1-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Joiner one",
          phoneE164: integrationTestPhone(`conc-100-1-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      memberOneId = memberOne.id;

      const memberTwo = await prisma.person.create({
        data: {
          email: `conc-100-2-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Joiner two",
          phoneE164: integrationTestPhone(`conc-100-2-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      memberTwoId = memberTwo.id;

      const pickup = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Queue join pickup",
          streetAddress: "3 Test Ln",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
          pickupHours: [{ day: "saturday", start: "09:00", end: "12:00" }],
        },
      });

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `Queue join product ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
        },
      });
      productId = product.id;

      await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId: `conc-100-${suffix}`,
          pickupLocationId: pickup.id,
          mode: BatchMode.batch,
          productionQuantity: 2,
          availableQuantity: 0,
          openAt,
          closeAt,
          readyAt,
          effectivePickupWindow,
          status: BatchStatus.open,
        },
      });
    });

    afterAll(async () => {
      await prisma.person
        .delete({ where: { id: producerId } })
        .catch(() => {
          /* fixture may already be gone */
        });
    });

    it("assigns distinct FIFO positions when two members join the queue concurrently", async () => {
      const results = await Promise.allSettled([
        joinProductQueue(memberOneId, { productId, quantity: 1 }),
        joinProductQueue(memberTwoId, { productId, quantity: 1 }),
      ]);

      expect(results.every((r) => r.status === "fulfilled")).toBe(true);

      const entries = await prisma.queueEntry.findMany({
        where: { productId, status: "waiting" },
        orderBy: { position: "asc" },
        select: { memberId: true, position: true },
      });

      expect(entries).toHaveLength(2);
      expect(entries[0]!.position).toBe(1);
      expect(entries[1]!.position).toBe(2);
      expect(new Set(entries.map((e) => e.memberId)).size).toBe(2);
    });
  });

  describe("concurrent bid win confirmations (UC-SC-101)", () => {
    const suffix = `${suiteSuffix}-101`;
    let auctionId: string;
    let winningBidId: string;
    let winnerId: string;
    let producerId: string;

    beforeAll(async () => {
      const now = Date.now();
      const { openAt, closeAt, readyAt, effectivePickupWindow } =
        batchSchedule(now);
      const closedAt = new Date(now - 30 * 60 * 1000);

      const producer = await prisma.person.create({
        data: {
          email: `conc-101-producer-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Confirm race producer",
          phoneE164: integrationTestPhone(`conc-101-producer-${suffix}`),
          roles: {
            create: [{ role: RoleKind.producer }, { role: RoleKind.member }],
          },
          producerPlan: { create: {} },
        },
      });
      producerId = producer.id;

      const winner = await prisma.person.create({
        data: {
          email: `conc-101-winner-${suffix}@integration.test`,
          passwordHash: "integration-test-not-a-real-hash",
          displayName: "Provisional winner",
          phoneE164: integrationTestPhone(`conc-101-winner-${suffix}`),
          roles: { create: [{ role: RoleKind.member }] },
        },
      });
      winnerId = winner.id;

      const pickup = await prisma.pickupLocation.create({
        data: {
          producerId: producer.id,
          label: "Confirm race pickup",
          streetAddress: "4 Test Ln",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
          pickupHours: [{ day: "saturday", start: "09:00", end: "12:00" }],
        },
      });

      const product = await prisma.product.create({
        data: {
          producerId: producer.id,
          name: `Confirm race product ${suffix}`,
          grouping: ProductGrouping.food,
          sizeValue: 1,
          sizeUnit: SizeUnit.lb,
          status: ProductStatus.active,
        },
      });

      const batch = await prisma.batch.create({
        data: {
          productId: product.id,
          creationEventId: `conc-101-${suffix}`,
          pickupLocationId: pickup.id,
          mode: BatchMode.batch,
          productionQuantity: 3,
          availableQuantity: 3,
          openAt,
          closeAt,
          readyAt,
          effectivePickupWindow,
          status: BatchStatus.open,
        },
      });

      const auction = await prisma.auction.create({
        data: {
          batchId: batch.id,
          quantity: 1,
          reserveCents: null,
          startsAt: openAt,
          endsAt: new Date(now - 60 * 60 * 1000),
          confirmWindowHours: 24,
          status: AuctionStatus.closed,
          closedAt,
        },
      });
      auctionId = auction.id;

      const provisionalBid = await prisma.bid.create({
        data: {
          auctionId: auction.id,
          memberId: winner.id,
          amountCents: 2500,
          status: BidStatus.provisional,
        },
      });
      winningBidId = provisionalBid.id;

      await prisma.auction.update({
        where: { id: auction.id },
        data: { winningBidId: provisionalBid.id },
      });
    });

    afterAll(async () => {
      await prisma.person
        .delete({ where: { id: producerId } })
        .catch(() => {
          /* fixture may already be gone */
        });
    });

    it("creates only one order when the provisional winner confirms twice in parallel", async () => {
      const body = {
        fulfillmentMethod: "pickup" as const,
        paymentPreference: PaymentPref.cash,
      };

      const results = await Promise.allSettled([
        confirmAuctionWin(winnerId, auctionId, body),
        confirmAuctionWin(winnerId, auctionId, body),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const failure = rejected[0];
      expect(failure.status).toBe("rejected");
      if (failure.status === "rejected") {
        expect(failure.reason).toBeInstanceOf(AuctionServiceError);
        expect(failure.reason).toMatchObject({
          message: BID_CONFIRM_ALREADY_MESSAGE,
          status: 422,
        });
      }

      const orders = await prisma.order.findMany({
        where: { winningBidId },
        select: { id: true },
      });
      expect(orders).toHaveLength(1);

      const bid = await prisma.bid.findUniqueOrThrow({
        where: { id: winningBidId },
      });
      expect(bid.status).toBe(BidStatus.won);
    });
  });
});