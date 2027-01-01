import { hash } from "bcryptjs";
import {
  AuctionStatus,
  BatchMode,
  BatchStatus,
  BidStatus,
  FeedbackStatus,
  Prisma,
  PrismaClient,
  ProductChannelKind,
  FoodFulfillmentKind,
  ProductGrouping,
  ProductStatus,
  SizeUnit,
  SkillWantedStatus,
} from "@prisma/client";

import {
  DEMO_BATCH_EVENT_ID,
  DEMO_CASE3_EVENT_ID,
  DEMO_FEEDBACK_TITLE,
  DEMO_PICKUP_LABEL,
  DEMO_PRODUCER_SLUG,
  DEMO_PRODUCT_NAMES,
  DEMO_SKILL,
} from "./demo-seed-constants";

const prisma = new PrismaClient();

export const DEMO_CREDENTIALS = {
  founder: {
    email: process.env.FOUNDER_EMAIL ?? "founder@community-market.test",
    password: process.env.FOUNDER_PASSWORD ?? "founder-change-me-12",
    displayName: process.env.FOUNDER_DISPLAY_NAME ?? "Community Founder",
    phoneE164: process.env.FOUNDER_PHONE ?? "+15555550100",
  },
  producer: {
    email: process.env.DEMO_PRODUCER_EMAIL ?? "demo-producer@community-market.test",
    password: process.env.DEMO_PRODUCER_PASSWORD ?? "demo-producer-password-12",
    displayName: process.env.DEMO_PRODUCER_DISPLAY_NAME ?? "Demo Farm Producer",
    phoneE164: process.env.DEMO_PRODUCER_PHONE ?? "+15555550201",
  },
  member: {
    email: process.env.DEMO_MEMBER_EMAIL ?? "demo-member@community-market.test",
    password: process.env.DEMO_MEMBER_PASSWORD ?? "demo-member-password-12",
    displayName: process.env.DEMO_MEMBER_DISPLAY_NAME ?? "Demo Member",
    phoneE164: process.env.DEMO_MEMBER_PHONE ?? "+15555550202",
  },
} as const;

function demoBatchTimes() {
  const now = Date.now();
  const openAt = new Date(now - 60 * 60 * 1000);
  const closeAt = new Date(now + 7 * 24 * 60 * 60 * 1000);
  const readyAt = new Date(closeAt.getTime() + 2 * 60 * 60 * 1000);
  const pickupStart = new Date(now + 8 * 24 * 60 * 60 * 1000);
  pickupStart.setUTCHours(16, 0, 0, 0);
  const pickupEnd = new Date(pickupStart.getTime() + 2 * 60 * 60 * 1000);
  return {
    openAt,
    closeAt,
    readyAt,
    effectivePickupWindow: {
      start_ts: pickupStart.toISOString(),
      end_ts: pickupEnd.toISOString(),
    },
  };
}

async function upsertPerson(input: {
  email: string;
  password: string;
  displayName: string;
  phoneE164: string;
  roles: Array<"member" | "producer" | "admin" | "founder">;
  postalCode?: string;
}) {
  const passwordHash = await hash(input.password, 12);
  const person = await prisma.person.upsert({
    where: { email: input.email },
    update: {
      passwordHash,
      displayName: input.displayName,
      phoneE164: input.phoneE164,
      emailVerified: new Date(),
      ...(input.postalCode ? { postalCode: input.postalCode } : {}),
    },
    create: {
      email: input.email,
      passwordHash,
      displayName: input.displayName,
      phoneE164: input.phoneE164,
      emailVerified: new Date(),
      postalCode: input.postalCode ?? "62704",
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

async function ensureSystemConfig() {
  await prisma.systemConfig.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });
}

async function ensureFounder() {
  const creds = DEMO_CREDENTIALS.founder;
  await upsertPerson({
    email: creds.email,
    password: creds.password,
    displayName: creds.displayName,
    phoneE164: creds.phoneE164,
    roles: ["member", "admin", "founder"],
  });
  console.log(`Founder admin ready: ${creds.email}`);
}

async function ensureDemoProducer() {
  const creds = DEMO_CREDENTIALS.producer;
  const producer = await upsertPerson({
    email: creds.email,
    password: creds.password,
    displayName: creds.displayName,
    phoneE164: creds.phoneE164,
    roles: ["member", "producer"],
    postalCode: "62704",
  });

  await prisma.producerPlan.upsert({
    where: { producerId: producer.id },
    update: {},
    create: { producerId: producer.id, tier: "free" },
  });

  await prisma.producerProfile.upsert({
    where: { personId: producer.id },
    update: { tagline: "Launch-preview demo producer (seeded)." },
    create: {
      personId: producer.id,
      slug: DEMO_PRODUCER_SLUG,
      tagline: "Launch-preview demo producer (seeded).",
    },
  });

  await prisma.producerOnboarding.upsert({
    where: { producerId: producer.id },
    update: {
      currentStep: 3,
      step1Complete: true,
      step2Complete: true,
      step3Complete: true,
      completedAt: new Date(),
    },
    create: {
      producerId: producer.id,
      currentStep: 3,
      step1Complete: true,
      step2Complete: true,
      step3Complete: true,
      completedAt: new Date(),
    },
  });

  let pickup = await prisma.pickupLocation.findFirst({
    where: { producerId: producer.id, label: DEMO_PICKUP_LABEL },
  });
  if (!pickup) {
    pickup = await prisma.pickupLocation.create({
      data: {
        producerId: producer.id,
        label: DEMO_PICKUP_LABEL,
        streetAddress: "200 Demo Lane",
        city: "Springfield",
        state: "IL",
        postalCode: "62704",
        pickupHours: [{ day: "saturday", start: "09:00", end: "12:00" }],
      },
    });
  }

  return { producer, pickup };
}

async function ensureDemoMember() {
  const creds = DEMO_CREDENTIALS.member;
  return upsertPerson({
    email: creds.email,
    password: creds.password,
    displayName: creds.displayName,
    phoneE164: creds.phoneE164,
    roles: ["member"],
    postalCode: "62704",
  });
}

type DemoProductSpec = {
  name: string;
  grouping: ProductGrouping;
  foodFulfillmentKind?: FoodFulfillmentKind | null;
  priceCents: number;
  channels: ProductChannelKind[];
};

const DEMO_PRODUCTS: DemoProductSpec[] = [
  {
    name: DEMO_PRODUCT_NAMES.sourdough,
    grouping: ProductGrouping.food,
    foodFulfillmentKind: FoodFulfillmentKind.ready_now,
    priceCents: 900,
    channels: [ProductChannelKind.buy_now],
  },
  {
    name: DEMO_PRODUCT_NAMES.tomatoes,
    grouping: ProductGrouping.food,
    foodFulfillmentKind: FoodFulfillmentKind.made_for_pickup,
    priceCents: 600,
    channels: [ProductChannelKind.buy_now],
  },
  {
    name: DEMO_PRODUCT_NAMES.jamOnHand,
    grouping: ProductGrouping.food,
    foodFulfillmentKind: FoodFulfillmentKind.ready_now,
    priceCents: 1200,
    channels: [ProductChannelKind.buy_now],
  },
  {
    name: DEMO_PRODUCT_NAMES.hens,
    grouping: ProductGrouping.livestock,
    priceCents: 4500,
    channels: [ProductChannelKind.buy_now, ProductChannelKind.auction],
  },
];

async function ensureProduct(
  producerId: string,
  spec: DemoProductSpec,
) {
  let product = await prisma.product.findFirst({
    where: { producerId, name: spec.name },
  });

  if (!product) {
    product = await prisma.product.create({
      data: {
        producerId,
        name: spec.name,
        description: "Seeded for launch preview (T10.4).",
        grouping: spec.grouping,
        foodFulfillmentKind:
          spec.grouping === ProductGrouping.food
            ? (spec.foodFulfillmentKind ?? null)
            : null,
        sizeValue: 1,
        sizeUnit:
          spec.grouping === ProductGrouping.livestock
            ? SizeUnit.each
            : SizeUnit.lb,
        status: ProductStatus.active,
        channels: {
          create: spec.channels.map((channel) => ({
            channel,
            enabled: true,
            config:
              channel === ProductChannelKind.buy_now
                ? { price_cents: spec.priceCents }
                : {},
          })),
        },
      },
    });
  } else {
    await prisma.product.update({
      where: { id: product.id },
      data: {
        foodFulfillmentKind:
          spec.grouping === ProductGrouping.food
            ? (spec.foodFulfillmentKind ?? null)
            : null,
      },
    });
    for (const channel of spec.channels) {
      await prisma.productChannel.upsert({
        where: {
          productId_channel: { productId: product.id, channel },
        },
        update:
          channel === ProductChannelKind.buy_now
            ? { enabled: true, config: { price_cents: spec.priceCents } }
            : { enabled: true },
        create: {
          productId: product.id,
          channel,
          enabled: true,
          config:
            channel === ProductChannelKind.buy_now
              ? { price_cents: spec.priceCents }
              : {},
        },
      });
    }
  }

  return product;
}

async function ensureCase3JamListing(
  productId: string,
  pickupLocationId: string,
) {
  const times = demoBatchTimes();
  const existing = await prisma.batch.findFirst({
    where: { productId, creationEventId: DEMO_CASE3_EVENT_ID },
  });
  if (existing) {
    return existing;
  }

  await prisma.batchCapacityPool.create({
    data: {
      creationEventId: DEMO_CASE3_EVENT_ID,
      productionQuantity: 10,
      availableQuantity: 10,
      leadTimeDays: 0,
      memberPicksHandoffDate: true,
      listingOpenAt: times.openAt,
      listingCloseAt: times.closeAt,
    },
  });

  return prisma.batch.create({
    data: {
      productId,
      creationEventId: DEMO_CASE3_EVENT_ID,
      pickupLocationId,
      mode: BatchMode.batch,
      productionQuantity: null,
      availableQuantity: null,
      openAt: times.openAt,
      closeAt: times.closeAt,
      readyAt: times.readyAt,
      effectivePickupWindow: Prisma.DbNull,
      status: BatchStatus.open,
    },
  });
}

async function ensureBatchForProduct(
  productId: string,
  pickupLocationId: string,
  productionQuantity: number,
) {
  const times = demoBatchTimes();
  const existing = await prisma.batch.findFirst({
    where: { productId, creationEventId: DEMO_BATCH_EVENT_ID },
  });
  if (existing) {
    return existing;
  }

  return prisma.batch.create({
    data: {
      productId,
      creationEventId: DEMO_BATCH_EVENT_ID,
      pickupLocationId,
      mode: BatchMode.batch,
      productionQuantity,
      availableQuantity: productionQuantity,
      openAt: times.openAt,
      closeAt: times.closeAt,
      readyAt: times.readyAt,
      effectivePickupWindow: times.effectivePickupWindow,
      status: BatchStatus.open,
    },
  });
}

async function ensureOpenAuctionWithBid(input: {
  batchId: string;
  memberId: string;
  lotQuantity: number;
  closeAt: Date;
}) {
  const confirmWindowHours = 24;
  const endsAt = new Date(
    input.closeAt.getTime() - (confirmWindowHours + 1) * 3_600_000,
  );
  const startsAt = new Date(Date.now() - 30 * 60 * 1000);

  let auction = await prisma.auction.findFirst({
    where: { batchId: input.batchId, status: AuctionStatus.open },
  });

  if (!auction) {
    auction = await prisma.$transaction(async (tx) => {
      const batch = await tx.batch.findUniqueOrThrow({
        where: { id: input.batchId },
      });
      const available = batch.availableQuantity ?? 0;
      if (available < input.lotQuantity) {
        throw new Error(
          `Demo seed: batch ${input.batchId} needs ${input.lotQuantity} available units for the open bid`,
        );
      }
      await tx.batch.update({
        where: { id: input.batchId },
        data: { availableQuantity: available - input.lotQuantity },
      });
      return tx.auction.create({
        data: {
          batchId: input.batchId,
          quantity: input.lotQuantity,
          reserveCents: 4000,
          startsAt,
          endsAt,
          confirmWindowHours,
          status: AuctionStatus.open,
        },
      });
    });
  }

  const existingBid = await prisma.bid.findFirst({
    where: { auctionId: auction.id, memberId: input.memberId },
  });
  if (!existingBid) {
    await prisma.bid.create({
      data: {
        auctionId: auction.id,
        memberId: input.memberId,
        amountCents: 4200,
        status: BidStatus.active,
      },
    });
  }

  return auction;
}

async function ensureSkillWanted(producerId: string) {
  const existing = await prisma.skillWanted.findFirst({
    where: { producerId, skill: DEMO_SKILL },
  });
  if (existing) {
    return existing;
  }
  return prisma.skillWanted.create({
    data: {
      producerId,
      skill: DEMO_SKILL,
      description: "Looking for help winterizing coops before first frost.",
      status: SkillWantedStatus.active,
    },
  });
}

async function ensureFeedback(personId: string) {
  const existing = await prisma.feedback.findFirst({
    where: { personId, title: DEMO_FEEDBACK_TITLE },
  });
  if (existing) {
    return existing;
  }
  return prisma.feedback.create({
    data: {
      personId,
      title: DEMO_FEEDBACK_TITLE,
      description:
        "Seeded feedback for launch preview — show pickup window end time on browse cards.",
      status: FeedbackStatus.open,
    },
  });
}

/** Idempotent demo dataset for T10.4. */
export async function seedDemoEnvironment() {
  await ensureSystemConfig();
  await ensureFounder();
  const member = await ensureDemoMember();
  const { producer, pickup } = await ensureDemoProducer();

  const batches = [];
  for (const spec of DEMO_PRODUCTS) {
    const product = await ensureProduct(producer.id, spec);
  if (spec.name === DEMO_PRODUCT_NAMES.jamOnHand) {
      const batch = await ensureCase3JamListing(product.id, pickup.id);
      batches.push({ spec, product, batch });
      continue;
    }
    const batch = await ensureBatchForProduct(
      product.id,
      pickup.id,
      spec.name === DEMO_PRODUCT_NAMES.hens ? 4 : 24,
    );
    batches.push({ spec, product, batch });
  }

  const hensBatch = batches.find(
    (row) => row.spec.name === DEMO_PRODUCT_NAMES.hens,
  )?.batch;
  if (hensBatch) {
    await ensureOpenAuctionWithBid({
      batchId: hensBatch.id,
      memberId: member.id,
      lotQuantity: 1,
      closeAt: hensBatch.closeAt,
    });
  }

  await ensureSkillWanted(producer.id);
  await ensureFeedback(member.id);

  console.log("Demo seed complete.");
  console.log(
    `  Producer store: /producers/${DEMO_PRODUCER_SLUG} (login: ${DEMO_CREDENTIALS.producer.email})`,
  );
  console.log(`  Member login: ${DEMO_CREDENTIALS.member.email}`);
}

/** Assert T10.4 demo entities exist (for tests and smoke checks). */
export async function assertDemoSeedInvariants() {
  const founder = await prisma.person.findUnique({
    where: { email: DEMO_CREDENTIALS.founder.email },
    include: { roles: true },
  });
  assertRole(founder, "founder");
  assertRole(founder, "admin");

  const producer = await prisma.person.findUnique({
    where: { email: DEMO_CREDENTIALS.producer.email },
    include: {
      roles: true,
      products: { include: { batches: true, channels: true } },
      producerProfile: true,
      skillsWanted: true,
    },
  });
  if (!producer) {
    throw new Error("Demo producer missing");
  }
  assertRole(producer, "producer");
  if (producer.producerProfile?.slug !== DEMO_PRODUCER_SLUG) {
    throw new Error("Demo producer slug mismatch");
  }
  if (producer.products.length !== 4) {
    throw new Error(`Expected 4 demo products, got ${producer.products.length}`);
  }
  const groupings = new Set(producer.products.map((p) => p.grouping));
  if (!groupings.has(ProductGrouping.food) || !groupings.has(ProductGrouping.livestock)) {
    throw new Error("Demo products must span food and livestock groupings");
  }
  const demoBatches = producer.products.flatMap((p) =>
    p.batches.filter((b) => b.creationEventId === DEMO_BATCH_EVENT_ID),
  );
  if (demoBatches.length !== 3) {
    throw new Error(`Expected 3 legacy demo batches, got ${demoBatches.length}`);
  }

  const case3Pool = await prisma.batchCapacityPool.findUnique({
    where: { creationEventId: DEMO_CASE3_EVENT_ID },
  });
  if (!case3Pool?.memberPicksHandoffDate) {
    throw new Error("Expected demo Case 3 capacity pool");
  }

  for (const product of producer.products) {
    const buyNow = product.channels.find(
      (c) => c.channel === ProductChannelKind.buy_now,
    );
    if (!buyNow?.enabled) {
      throw new Error(`Demo product ${product.name} must have buy_now enabled`);
    }
    const config = buyNow.config as { price_cents?: number; priceCents?: number };
    if (typeof config.price_cents !== "number" || config.price_cents <= 0) {
      throw new Error(
        `Demo product ${product.name} buy_now config must use price_cents (got ${JSON.stringify(config)})`,
      );
    }
    if (config.priceCents != null) {
      throw new Error(
        `Demo product ${product.name} buy_now config must not use camelCase priceCents`,
      );
    }
    if (product.grouping === ProductGrouping.livestock) {
      if (product.foodFulfillmentKind != null) {
        throw new Error(
          `Livestock demo product ${product.name} must not set food fulfillment kind`,
        );
      }
    } else if (product.foodFulfillmentKind == null) {
      throw new Error(
        `Food demo product ${product.name} must set food_fulfillment_kind`,
      );
    }
  }

  const member = await prisma.person.findUnique({
    where: { email: DEMO_CREDENTIALS.member.email },
    include: { roles: true, feedbackPosts: true },
  });
  if (!member) {
    throw new Error("Demo member missing");
  }
  assertRole(member, "member");
  if (member.roles.some((r) => r.role === "producer")) {
    throw new Error("Demo member must not be a producer");
  }

  const openAuctions = await prisma.auction.count({
    where: {
      status: AuctionStatus.open,
      batch: {
        creationEventId: DEMO_BATCH_EVENT_ID,
        product: { producerId: producer.id },
      },
    },
  });
  if (openAuctions !== 1) {
    throw new Error(`Expected 1 open demo bid, got ${openAuctions} open auctions`);
  }

  const demoBids = await prisma.bid.count({
    where: {
      memberId: member.id,
      auction: {
        batch: { creationEventId: DEMO_BATCH_EVENT_ID },
      },
    },
  });
  if (demoBids < 1) {
    throw new Error("Expected at least one demo bid from the member");
  }

  const skills = producer.skillsWanted.filter(
    (s) => s.skill === DEMO_SKILL && s.status === SkillWantedStatus.active,
  );
  if (skills.length !== 1) {
    throw new Error("Expected one active demo skills-wanted entry");
  }

  const feedback = member.feedbackPosts.filter(
    (f) => f.title === DEMO_FEEDBACK_TITLE,
  );
  if (feedback.length !== 1) {
    throw new Error("Expected one demo feedback item");
  }
}

function assertRole(
  person: { roles: { role: string }[] } | null | undefined,
  role: string,
) {
  if (!person?.roles.some((r) => r.role === role)) {
    throw new Error(`Expected demo person to have role ${role}`);
  }
}

export async function disconnectDemoSeedClient() {
  await prisma.$disconnect();
}