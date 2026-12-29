import type { BatchStatus, Prisma, ProducerPlanTier } from "@prisma/client";

import { prisma } from "@/lib/db";

import { ProducerCapacityError } from "./capacity-errors";
import { computeEffectiveTier } from "./plan-display";

export type ProducerPlanSnapshot = {
  tier: ProducerPlanTier;
  paidThrough: Date | null;
  sponsorThrough: Date | null;
};

export type ProducerCapacityConfig = {
  producerFreeMaxActiveProducts: number;
  producerPaidMaxActiveProducts: number;
  producerFreeMaxBatchesPerProduct: number;
  producerPaidMaxBatchesPerProduct: number;
};

const DEFAULT_CAPACITY_CONFIG: ProducerCapacityConfig = {
  producerFreeMaxActiveProducts: 10,
  producerPaidMaxActiveProducts: 50,
  producerFreeMaxBatchesPerProduct: 5,
  producerPaidMaxBatchesPerProduct: 10,
};

export const NON_TERMINAL_BATCH_STATUSES: BatchStatus[] = [
  "scheduled",
  "open",
  "closed",
  "ready",
];

export function computeHasElevatedProducerLimits(
  plan: ProducerPlanSnapshot | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!plan) return false;
  const paidElevated =
    plan.tier === "paid" &&
    plan.paidThrough !== null &&
    plan.paidThrough.getTime() > now.getTime();
  const sponsorElevated =
    plan.sponsorThrough !== null &&
    plan.sponsorThrough.getTime() > now.getTime();
  return paidElevated || sponsorElevated;
}

export async function loadProducerCapacityConfig(): Promise<ProducerCapacityConfig> {
  const row = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  if (!row) return DEFAULT_CAPACITY_CONFIG;
  return {
    producerFreeMaxActiveProducts: row.producerFreeMaxActiveProducts,
    producerPaidMaxActiveProducts: row.producerPaidMaxActiveProducts,
    producerFreeMaxBatchesPerProduct: row.producerFreeMaxBatchesPerProduct,
    producerPaidMaxBatchesPerProduct: row.producerPaidMaxBatchesPerProduct,
  };
}

export function resolveProducerActiveProductLimit(
  config: ProducerCapacityConfig,
  elevated: boolean,
): number {
  return elevated
    ? config.producerPaidMaxActiveProducts
    : config.producerFreeMaxActiveProducts;
}

export function resolveProducerBatchLimit(
  config: ProducerCapacityConfig,
  elevated: boolean,
): number {
  return elevated
    ? config.producerPaidMaxBatchesPerProduct
    : config.producerFreeMaxBatchesPerProduct;
}

export async function loadProducerPlanSnapshot(
  producerId: string,
): Promise<ProducerPlanSnapshot | null> {
  const plan = await prisma.producerPlan.findUnique({
    where: { producerId },
    select: { tier: true, paidThrough: true, sponsorThrough: true },
  });
  return plan;
}

export async function resolveProducerCapacityContext(
  producerId: string,
  now: Date = new Date(),
): Promise<{
  config: ProducerCapacityConfig;
  plan: ProducerPlanSnapshot | null;
  elevated: boolean;
  effectiveTier: ProducerPlanTier;
  activeProductLimit: number;
  batchLimit: number;
}> {
  const [config, plan] = await Promise.all([
    loadProducerCapacityConfig(),
    loadProducerPlanSnapshot(producerId),
  ]);
  const elevated = computeHasElevatedProducerLimits(plan, now);
  const effectiveTier = computeEffectiveTier(
    plan?.tier ?? "free",
    plan?.paidThrough ?? null,
    now,
  );
  return {
    config,
    plan,
    elevated,
    effectiveTier,
    activeProductLimit: resolveProducerActiveProductLimit(config, elevated),
    batchLimit: resolveProducerBatchLimit(config, elevated),
  };
}

export async function countActiveProductsForProducer(
  producerId: string,
  tx?: Prisma.TransactionClient,
): Promise<number> {
  const client = tx ?? prisma;
  return client.product.count({
    where: { producerId, status: "active" },
  });
}

export async function countNonTerminalBatchesForProduct(
  productId: string,
  tx?: Prisma.TransactionClient,
): Promise<number> {
  const client = tx ?? prisma;
  return client.batch.count({
    where: {
      productId,
      archivedAt: null,
      status: { in: NON_TERMINAL_BATCH_STATUSES },
    },
  });
}

export async function assertCanAddActiveProduct(
  producerId: string,
  now: Date = new Date(),
): Promise<void> {
  const ctx = await resolveProducerCapacityContext(producerId, now);
  const count = await countActiveProductsForProducer(producerId);
  if (count >= ctx.activeProductLimit) {
    throw ProducerCapacityError.activeProductCap({
      limit: ctx.activeProductLimit,
      count,
      elevated: ctx.elevated,
    });
  }
}

export async function assertCanAddBatchForProduct(
  producerId: string,
  productId: string,
  additional = 1,
  now: Date = new Date(),
): Promise<void> {
  const ctx = await resolveProducerCapacityContext(producerId, now);
  const count = await countNonTerminalBatchesForProduct(productId);
  if (count + additional > ctx.batchLimit) {
    throw ProducerCapacityError.batchCap({
      limit: ctx.batchLimit,
      count,
      elevated: ctx.elevated,
    });
  }
}

export type ProducerCapacityUsage = {
  effectiveTier: ProducerPlanTier;
  elevated: boolean;
  paidThrough: Date | null;
  sponsorThrough: Date | null;
  activeCount: number;
  activeLimit: number;
  freeActiveLimit: number;
  batchLimit: number;
  atActiveCap: boolean;
  overFreeLimitWithoutElevation: boolean;
  caps: {
    free: {
      maxImages: number;
      maxVideos: number;
      maxVideoSeconds: number;
      maxActiveProducts: number;
      maxBatchesPerProduct: number;
    };
    elevated: {
      maxImages: number;
      maxVideos: number;
      maxVideoSeconds: number;
      maxActiveProducts: number;
      maxBatchesPerProduct: number;
    };
  };
};

export async function loadProducerCapacityUsage(
  producerId: string,
  now: Date = new Date(),
): Promise<ProducerCapacityUsage> {
  const [ctx, activeCount, configRow] = await Promise.all([
    resolveProducerCapacityContext(producerId, now),
    countActiveProductsForProducer(producerId),
    prisma.systemConfig.findUnique({ where: { id: 1 } }),
  ]);

  const media = configRow ?? {
    mediaFreeMaxImages: 6,
    mediaFreeMaxVideos: 1,
    mediaFreeMaxVideoSeconds: 60,
    mediaPaidMaxImages: 12,
    mediaPaidMaxVideos: 3,
    mediaPaidMaxVideoSeconds: 180,
  };

  const freeActiveLimit = resolveProducerActiveProductLimit(ctx.config, false);

  return {
    effectiveTier: ctx.effectiveTier,
    elevated: ctx.elevated,
    paidThrough: ctx.plan?.paidThrough ?? null,
    sponsorThrough: ctx.plan?.sponsorThrough ?? null,
    activeCount,
    activeLimit: ctx.activeProductLimit,
    freeActiveLimit,
    batchLimit: ctx.batchLimit,
    atActiveCap: activeCount >= ctx.activeProductLimit,
    overFreeLimitWithoutElevation:
      !ctx.elevated && activeCount > freeActiveLimit,
    caps: {
      free: {
        maxImages: media.mediaFreeMaxImages,
        maxVideos: media.mediaFreeMaxVideos,
        maxVideoSeconds: media.mediaFreeMaxVideoSeconds,
        maxActiveProducts: ctx.config.producerFreeMaxActiveProducts,
        maxBatchesPerProduct: ctx.config.producerFreeMaxBatchesPerProduct,
      },
      elevated: {
        maxImages: media.mediaPaidMaxImages,
        maxVideos: media.mediaPaidMaxVideos,
        maxVideoSeconds: media.mediaPaidMaxVideoSeconds,
        maxActiveProducts: ctx.config.producerPaidMaxActiveProducts,
        maxBatchesPerProduct: ctx.config.producerPaidMaxBatchesPerProduct,
      },
    },
  };
}