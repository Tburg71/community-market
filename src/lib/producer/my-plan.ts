import { prisma } from "@/lib/db";
import {
  computeEffectiveTier,
  isPlanExpiringWithinDays,
} from "@/lib/producer/plan-display";

export type ProducerMyPlanView = {
  effectiveTier: "free" | "paid";
  storedTier: "free" | "paid";
  paidThrough: Date | null;
  paidExpired: boolean;
  expiringSoon: boolean;
  caps: {
    free: { maxImages: number; maxVideos: number; maxVideoSeconds: number };
    paid: { maxImages: number; maxVideos: number; maxVideoSeconds: number };
  };
};

export async function loadProducerMyPlan(
  producerId: string,
  now: Date = new Date(),
): Promise<ProducerMyPlanView> {
  const [plan, config] = await Promise.all([
    prisma.producerPlan.findUnique({ where: { producerId } }),
    prisma.systemConfig.findUnique({ where: { id: 1 } }),
  ]);

  const storedTier = plan?.tier ?? "free";
  const paidThrough = plan?.paidThrough ?? null;
  const effectiveTier = computeEffectiveTier(storedTier, paidThrough, now);
  const paidExpired =
    storedTier === "paid" &&
    paidThrough !== null &&
    paidThrough.getTime() <= now.getTime();

  const cfg = config ?? {
    mediaFreeMaxImages: 6,
    mediaFreeMaxVideos: 1,
    mediaFreeMaxVideoSeconds: 60,
    mediaPaidMaxImages: 12,
    mediaPaidMaxVideos: 3,
    mediaPaidMaxVideoSeconds: 180,
  };

  return {
    effectiveTier,
    storedTier,
    paidThrough,
    paidExpired,
    expiringSoon: isPlanExpiringWithinDays(paidThrough, 14, now),
    caps: {
      free: {
        maxImages: cfg.mediaFreeMaxImages,
        maxVideos: cfg.mediaFreeMaxVideos,
        maxVideoSeconds: cfg.mediaFreeMaxVideoSeconds,
      },
      paid: {
        maxImages: cfg.mediaPaidMaxImages,
        maxVideos: cfg.mediaPaidMaxVideos,
        maxVideoSeconds: cfg.mediaPaidMaxVideoSeconds,
      },
    },
  };
}