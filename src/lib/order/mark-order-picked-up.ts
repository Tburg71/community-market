import type { PickedUpSource } from "@prisma/client";

import { prisma } from "@/lib/db";

import { dispatchOrderPickedUpTrustPrompts } from "./trust-sms-notifications";
import { maybeMarkBatchPickedUp } from "./maybe-complete-batch";
import { OrderServiceError } from "./order-errors";
import {
  canTransitionOrderToPickedUp,
  ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE,
  ORDER_PICKED_UP_BY_BUYER_MESSAGE,
  ORDER_TERMINAL_STATUS_MESSAGE,
} from "./order-transitions";

export type SettledAmountInput =
  | { kind: "as_confirmed" }
  | { kind: "different_amount"; amountCents: number; settledNotes?: string | null };

export const ORDER_SETTLED_AMOUNT_INVALID_MESSAGE =
  "Enter a valid settled amount in cents.";

function settledFields(input: SettledAmountInput): {
  settledAmountCents: number | null;
  settledNotes: string | null;
} {
  if (input.kind === "as_confirmed") {
    return { settledAmountCents: null, settledNotes: null };
  }
  if (
    !Number.isInteger(input.amountCents) ||
    input.amountCents < 0
  ) {
    throw new OrderServiceError(ORDER_SETTLED_AMOUNT_INVALID_MESSAGE, 422);
  }
  const note =
    input.settledNotes?.trim() ?
      input.settledNotes.trim()
    : null;
  return {
    settledAmountCents: input.amountCents,
    settledNotes: note,
  };
}

export type MarkOrderPickedUpResult = {
  ref: string;
  status: "picked_up";
  pickedUpSource: PickedUpSource;
  settledAmountCents: number | null;
  settledNotes: string | null;
  alreadyComplete: boolean;
  batchCompleted: boolean;
};

export async function markProducerOrderPickedUp(
  producerId: string,
  orderRef: string,
  settled: SettledAmountInput,
  now: Date = new Date(),
): Promise<MarkOrderPickedUpResult> {
  const order = await prisma.order.findFirst({
    where: { id: orderRef, producerId },
    select: {
      id: true,
      status: true,
      pickedUpSource: true,
      settledAmountCents: true,
      settledNotes: true,
      batchId: true,
    },
  });

  if (!order) {
    throw new OrderServiceError("Not found", 404);
  }

  if (order.status === "picked_up") {
    if (order.pickedUpSource === "buyer" || order.pickedUpSource === "auto") {
      return {
        ref: order.id,
        status: "picked_up",
        pickedUpSource: order.pickedUpSource,
        settledAmountCents: order.settledAmountCents,
        settledNotes: order.settledNotes,
        alreadyComplete: true,
        batchCompleted: false,
      };
    }
    return {
      ref: order.id,
      status: "picked_up",
      pickedUpSource: order.pickedUpSource ?? "producer",
      settledAmountCents: order.settledAmountCents,
      settledNotes: order.settledNotes,
      alreadyComplete: true,
      batchCompleted: false,
    };
  }

  if (order.status === "cancelled") {
    throw new OrderServiceError(ORDER_TERMINAL_STATUS_MESSAGE, 422);
  }

  if (!canTransitionOrderToPickedUp(order.status)) {
    throw new OrderServiceError(ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE, 422);
  }

  const { settledAmountCents, settledNotes } = settledFields(settled);

  let batchCompleted = false;
  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: "ready" },
      data: {
        status: "picked_up",
        pickedUpAt: now,
        pickedUpSource: "producer",
        settledAmountCents,
        settledNotes,
      },
    });

    if (updated.count === 0) {
      const current = await tx.order.findUnique({
        where: { id: order.id },
        select: { status: true, pickedUpSource: true },
      });
      if (
        current?.status === "picked_up" &&
        (current.pickedUpSource === "buyer" ||
          current.pickedUpSource === "auto")
      ) {
        throw new OrderServiceError(ORDER_PICKED_UP_BY_BUYER_MESSAGE, 409);
      }
      throw new OrderServiceError(ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE, 422);
    }

    if (order.batchId) {
      batchCompleted = await maybeMarkBatchPickedUp(tx, order.batchId, now);
    }
  });

  void dispatchOrderPickedUpTrustPrompts({ orderId: order.id }).catch(
    (error) => {
      console.error("trust rating SMS failed", error);
    },
  );

  return {
    ref: order.id,
    status: "picked_up",
    pickedUpSource: "producer",
    settledAmountCents,
    settledNotes,
    alreadyComplete: false,
    batchCompleted,
  };
}

export type UpdateSettledAmountResult = {
  ref: string;
  settledAmountCents: number | null;
  settledNotes: string | null;
};

export async function updateProducerOrderSettledAmount(
  producerId: string,
  orderRef: string,
  settled: SettledAmountInput,
): Promise<UpdateSettledAmountResult> {
  const order = await prisma.order.findFirst({
    where: { id: orderRef, producerId },
    select: { id: true, status: true },
  });

  if (!order) {
    throw new OrderServiceError("Not found", 404);
  }

  if (order.status !== "picked_up") {
    throw new OrderServiceError(
      "Settled amount can only be edited on picked-up orders.",
      422,
    );
  }

  const { settledAmountCents, settledNotes } = settledFields(settled);

  await prisma.order.update({
    where: { id: order.id },
    data: { settledAmountCents, settledNotes },
  });

  return {
    ref: order.id,
    settledAmountCents,
    settledNotes,
  };
}