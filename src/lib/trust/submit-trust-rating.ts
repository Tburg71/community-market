import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

import { TrustRatingError } from "./trust-rating-errors";
import {
  isTrustRatingWindowOpen,
  trustRatingWindowEndsAt,
} from "./trust-rating-window";

const SCORE_MIN = 1;
const SCORE_MAX = 5;
const FEEDBACK_MAX_LENGTH = 1000;

export type SubmitTrustRatingInput = {
  score: number;
  feedbackText?: string | null;
};

export type SubmitTrustRatingResult = {
  orderId: string;
  raterId: string;
  rateeId: string;
  score: number;
  submittedAt: string;
};

async function loadTrustConfig() {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  if (!config) {
    throw new TrustRatingError("System configuration missing", 500);
  }
  return config;
}

export async function submitOrderTrustRating(
  actorId: string,
  orderId: string,
  input: SubmitTrustRatingInput,
  now: Date = new Date(),
): Promise<SubmitTrustRatingResult> {
  if (
    !Number.isInteger(input.score) ||
    input.score < SCORE_MIN ||
    input.score > SCORE_MAX
  ) {
    throw new TrustRatingError("Score must be an integer from 1 to 5", 422, {
      field: "score",
    });
  }

  let feedbackText: string | null = input.feedbackText?.trim() ?? null;
  if (feedbackText === "") feedbackText = null;
  if (feedbackText && feedbackText.length > FEEDBACK_MAX_LENGTH) {
    throw new TrustRatingError(
      `Feedback must be at most ${FEEDBACK_MAX_LENGTH} characters`,
      422,
      { field: "feedbackText" },
    );
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      memberId: true,
      producerId: true,
      pickedUpAt: true,
    },
  });

  if (!order) {
    throw new TrustRatingError("Order not found", 404);
  }

  const isMember = actorId === order.memberId;
  const isProducer = actorId === order.producerId;
  if (!isMember && !isProducer) {
    throw new TrustRatingError("Not allowed to rate on this order", 403);
  }

  if (order.status !== "picked_up" || !order.pickedUpAt) {
    throw new TrustRatingError(
      "Ratings are only available after pickup is complete",
      422,
    );
  }

  const config = await loadTrustConfig();
  if (
    !isTrustRatingWindowOpen(
      order.pickedUpAt,
      config.trustRatingWindowDays,
      now,
    )
  ) {
    throw new TrustRatingError("The rating window for this order has closed", 422);
  }

  const existing = await prisma.orderTrustRating.findUnique({
    where: {
      orderId_raterId: { orderId: order.id, raterId: actorId },
    },
    select: { id: true, voidedAt: true },
  });
  if (existing) {
    throw new TrustRatingError("You have already rated this order", 409);
  }

  const rateeId = isMember ? order.producerId : order.memberId;

  try {
    const row = await prisma.orderTrustRating.create({
      data: {
        orderId: order.id,
        raterId: actorId,
        rateeId,
        score: input.score,
        feedbackText,
      },
    });
    return {
      orderId: order.id,
      raterId: actorId,
      rateeId,
      score: row.score,
      submittedAt: row.submittedAt.toISOString(),
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new TrustRatingError("You have already rated this order", 409);
    }
    throw error;
  }
}

/** Exported for tests — window end helper with config lookup. */
export async function getTrustRatingWindowEndForOrder(
  orderId: string,
): Promise<Date | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { pickedUpAt: true },
  });
  if (!order?.pickedUpAt) return null;
  const config = await loadTrustConfig();
  return trustRatingWindowEndsAt(order.pickedUpAt, config.trustRatingWindowDays);
}