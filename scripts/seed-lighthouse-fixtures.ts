/**
 * Idempotent fixtures for Lighthouse CI member routes (T10.1).
 * Writes lighthouse-urls.json for scripts/lighthouse-auth.cjs and lighthouserc.cjs.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { hash } from "bcryptjs";
import {
  BatchMode,
  BatchStatus,
  FoodFulfillmentKind,
  PaymentPref,
  ProductChannelKind,
  ProductGrouping,
  ProductStatus,
  SaleChannel,
  SizeUnit,
} from "@prisma/client";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MEMBER_EMAIL =
  process.env.LIGHTHOUSE_MEMBER_EMAIL ?? "lighthouse@community-market.test";
const MEMBER_PASSWORD =
  process.env.LIGHTHOUSE_MEMBER_PASSWORD ?? "lighthouse-ci-password-12";
const PRODUCER_EMAIL =
  process.env.LIGHTHOUSE_PRODUCER_EMAIL ?? "lighthouse-producer@community-market.test";
const PRODUCER_PASSWORD =
  process.env.LIGHTHOUSE_PRODUCER_PASSWORD ?? "lighthouse-ci-password-12";

const FIXTURE_SLUG = "lighthouse-producer";
const FIXTURE_PRODUCT_NAME = "Lighthouse Honey";

async function upsertPerson(input: {
  email: string;
  password: string;
  displayName: string;
  phoneSuffix: string;
  roles: ("member" | "producer")[];
}) {
  const passwordHash = await hash(input.password, 12);
  const phoneE164 = `+1555555${input.phoneSuffix}`;

  const person = await prisma.person.upsert({
    where: { email: input.email },
    update: { passwordHash, displayName: input.displayName },
    create: {
      email: input.email,
      passwordHash,
      displayName: input.displayName,
      phoneE164,
      emailVerified: new Date(),
      postalCode: "62704",
    },
  });

  for (const role of input.roles) {
    await prisma.role.upsert({
      where: { personId_role: { personId: person.id, role } },
      update: {},
      create: { personId: person.id, role },
    });
  }

  return person;
}

async function main() {
  const member = await upsertPerson({
    email: MEMBER_EMAIL,
    password: MEMBER_PASSWORD,
    displayName: "Lighthouse Member",
    phoneSuffix: "0199",
    roles: ["member"],
  });

  const producer = await upsertPerson({
    email: PRODUCER_EMAIL,
    password: PRODUCER_PASSWORD,
    displayName: "Lighthouse Producer",
    phoneSuffix: "0198",
    roles: ["member", "producer"],
  });

  await prisma.producerPlan.upsert({
    where: { producerId: producer.id },
    update: {},
    create: { producerId: producer.id, tier: "free" },
  });

  await prisma.producerProfile.upsert({
    where: { personId: producer.id },
    update: {},
    create: {
      personId: producer.id,
      slug: FIXTURE_SLUG,
      tagline: "CI fixture producer",
    },
  });

  let pickup = await prisma.pickupLocation.findFirst({
    where: { producerId: producer.id, label: "Lighthouse pickup" },
  });
  if (!pickup) {
    pickup = await prisma.pickupLocation.create({
      data: {
        producerId: producer.id,
        label: "Lighthouse pickup",
        streetAddress: "100 Main St",
        city: "Springfield",
        state: "IL",
        postalCode: "62704",
        pickupHours: [
          { day: "saturday", start: "09:00", end: "12:00" },
        ],
      },
    });
  }

  let product = await prisma.product.findFirst({
    where: { producerId: producer.id, name: FIXTURE_PRODUCT_NAME },
  });
  if (!product) {
    product = await prisma.product.create({
      data: {
        producerId: producer.id,
        name: FIXTURE_PRODUCT_NAME,
        description: "Fixture jar for Lighthouse audits.",
        grouping: ProductGrouping.food,
        foodFulfillmentKind: FoodFulfillmentKind.ready_now,
        sizeValue: 1,
        sizeUnit: SizeUnit.lb,
        status: ProductStatus.active,
        channels: {
          create: {
            channel: ProductChannelKind.buy_now,
            enabled: true,
            config: { priceCents: 1200 },
          },
        },
      },
    });
  }

  const now = Date.now();
  const openAt = new Date(now - 60 * 60 * 1000);
  const closeAt = new Date(now + 7 * 24 * 60 * 60 * 1000);
  const readyAt = new Date(closeAt.getTime() + 2 * 60 * 60 * 1000);
  const pickupStart = new Date(now + 8 * 24 * 60 * 60 * 1000);
  pickupStart.setHours(10, 0, 0, 0);
  const pickupEnd = new Date(pickupStart.getTime() + 2 * 60 * 60 * 1000);

  let batch = await prisma.batch.findFirst({
    where: { productId: product.id, status: BatchStatus.open },
  });
  if (!batch) {
    batch = await prisma.batch.create({
      data: {
        productId: product.id,
        creationEventId: `lhci-${product.id}`,
        pickupLocationId: pickup.id,
        mode: BatchMode.batch,
        productionQuantity: 24,
        availableQuantity: 20,
        openAt,
        closeAt,
        readyAt,
        effectivePickupWindow: {
          start_ts: pickupStart.toISOString(),
          end_ts: pickupEnd.toISOString(),
        },
        status: BatchStatus.open,
      },
    });
  }

  let order = await prisma.order.findFirst({
    where: { memberId: member.id, batchId: batch.id },
  });
  if (!order) {
    order = await prisma.order.create({
      data: {
        memberId: member.id,
        producerId: producer.id,
        batchId: batch.id,
        status: "ordered",
        paymentPreference: PaymentPref.cash,
        saleChannel: SaleChannel.buy_now,
        fulfillmentMethod: "pickup",
        items: {
          create: {
            productId: product.id,
            quantity: 1,
            unitPriceCents: 1200,
          },
        },
      },
    });
  }

  const base = process.env.LIGHTHOUSE_BASE_URL ?? "http://localhost:3000";
  const payload = {
    baseUrl: base,
    signInEmail: MEMBER_EMAIL,
    signInPassword: MEMBER_PASSWORD,
    paths: {
      home: "/",
      browse: "/browse",
      productDetail: `/p/${product.id}`,
      orderDetail: `/order/${order.id}`,
      activity: "/activity",
    },
    urls: [
      `${base}/`,
      `${base}/browse`,
      `${base}/p/${product.id}`,
      `${base}/order/${order.id}`,
      `${base}/activity`,
    ],
  };

  const outPath = path.join(process.cwd(), "lighthouse-urls.json");
  writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  mkdirSync(path.join(process.cwd(), ".lighthouse"), { recursive: true });

  console.log(`Wrote ${outPath}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());