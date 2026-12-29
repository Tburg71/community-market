import type { Prisma } from "@prisma/client";

import { resolveEffectiveBatchAvailableQuantity } from "@/lib/batch/capacity-pool";
import { pickupLocalDateFromWindowStart } from "@/lib/batch/mto-eligible-pickup-dates";
import {
  decrementMtoDayCapCommittedUnits,
  incrementMtoDayCapCommittedUnits,
  releaseMtoDayCapForOrderBatch,
} from "@/lib/batch/mto-day-cap-reservation";
import { findMtoGroupDayCapPoolInTx } from "@/lib/batch/mto-capacity-group-day-cap";
import { findOrCreateMtoSliceBatch } from "@/lib/batch/mto-slice";
import {
  BatchStockError,
  releaseBatchStock,
  reserveBatchStock,
} from "@/lib/batch/stock-reservation";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { prisma } from "@/lib/db";

import { batchHasActiveBids } from "./active-bids";
import { OrderServiceError } from "./order-errors";
import {
  canMemberEditOrder,
  ORDER_EDIT_BLOCKED_MESSAGE,
} from "./order-member-display";
import {
  dispatchOrderUpdatedNotification,
  type OrderUpdatedChangeFlags,
} from "./order-notifications";
import type { PatchMemberOrderBody } from "./order-edit-validation";
import {
  lockAndValidateMtoOfferingInTx,
  materializeMtoSliceAndReserve,
  type MtoOfferingWithRelations,
} from "./mto-order-commit";
import { assertRovingSiblingOfferingInTx } from "./order-edit-roving";
import { buildPickupLocationSnapshot } from "./pickup-snapshot";
import { ORDER_DUPLICATE_BATCH_MESSAGE } from "./types";

function normalizeMemberNote(
  value: string | null | undefined,
  existing: string | null,
): string | null {
  if (value === undefined) {
    return existing;
  }
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

function pickupLocalDateForBatch(
  batch: {
    effectivePickupWindow: unknown;
    pickupLocation: { state: string } | null;
  } | null,
): string | null {
  if (!batch?.pickupLocation) return null;
  const start = pickupWindowStart(batch.effectivePickupWindow);
  if (!start) return null;
  return pickupLocalDateFromWindowStart(start, batch.pickupLocation.state);
}

async function clearCancelledOrderBatchConflictInTx(
  tx: Prisma.TransactionClient,
  memberId: string,
  producerId: string,
  batchId: string,
  currentOrderId: string,
): Promise<void> {
  const conflict = await tx.order.findFirst({
    where: {
      memberId,
      producerId,
      batchId,
      NOT: { id: currentOrderId },
    },
    select: { id: true, status: true },
  });
  if (!conflict) return;
  if (conflict.status === "cancelled") {
    await tx.order.update({
      where: { id: conflict.id },
      data: { batchId: null },
    });
    return;
  }
  throw new OrderServiceError(ORDER_DUPLICATE_BATCH_MESSAGE, 409);
}

async function adjustMtoDayCapDeltaInTx(
  tx: Prisma.TransactionClient,
  offering: MtoOfferingWithRelations,
  pickupLocalDate: string,
  delta: number,
): Promise<void> {
  if (delta === 0) return;
  const pickupLocalDateDb = new Date(`${pickupLocalDate}T00:00:00.000Z`);
  const pool = await findMtoGroupDayCapPoolInTx(tx, offering.creationEventId);
  const maxUnitsPerPickupDay =
    pool?.maxUnitsPerPickupDay ?? offering.maxUnitsPerPickupDay;

  if (delta > 0) {
    await incrementMtoDayCapCommittedUnits(
      tx,
      offering.id,
      pickupLocalDateDb,
      delta,
      maxUnitsPerPickupDay,
      offering.pickupLocation.state,
      offering.creationEventId,
    );
    return;
  }

  await decrementMtoDayCapCommittedUnits(
    tx,
    offering.id,
    pickupLocalDateDb,
    -delta,
    maxUnitsPerPickupDay,
    offering.pickupLocation.state,
    offering.creationEventId,
  );
}

async function loadMtoOfferingInTx(
  tx: Prisma.TransactionClient,
  offeringId: string,
): Promise<MtoOfferingWithRelations> {
  const offering = await tx.batch.findUnique({
    where: { id: offeringId },
    include: {
      product: {
        include: {
          channels: true,
          producer: { include: { producerDeliveryConfig: true } },
        },
      },
      pickupLocation: true,
    },
  });
  if (!offering) {
    throw new OrderServiceError("Offering not found", 404);
  }
  return offering;
}

export async function patchMemberOrder(
  memberId: string,
  orderRef: string,
  body: PatchMemberOrderBody,
  now: Date = new Date(),
): Promise<{ ref: string }> {
  const order = await prisma.order.findFirst({
    where: { id: orderRef, memberId },
    select: {
      id: true,
      status: true,
      producerId: true,
      memberNote: true,
      batchId: true,
      skillsWanted: { select: { skillWantedId: true }, take: 1 },
      items: { select: { id: true, quantity: true, productId: true } },
      batch: {
        select: {
          id: true,
          mode: true,
          status: true,
          closeAt: true,
          openAt: true,
          paused: true,
          creationEventId: true,
          availableQuantity: true,
          sourceOfferingBatchId: true,
          effectivePickupWindow: true,
          pickupLocation: {
            select: {
              label: true,
              streetAddress: true,
              city: true,
              state: true,
              postalCode: true,
            },
          },
        },
      },
    },
  });

  if (!order) {
    throw new OrderServiceError("Not found", 404);
  }

  if (!canMemberEditOrder(order, order.batch, now)) {
    throw new OrderServiceError(ORDER_EDIT_BLOCKED_MESSAGE, 422);
  }

  const isSkillsTrade = order.skillsWanted.length > 0;
  const currentQty = order.items.reduce((sum, row) => sum + row.quantity, 0);
  const newQty = body.quantity ?? currentQty;
  const newNote = normalizeMemberNote(body.memberNote, order.memberNote);

  if (isSkillsTrade) {
    if (
      body.quantity !== undefined ||
      body.pickupLocalDate !== undefined ||
      body.offeringBatchId !== undefined
    ) {
      throw new OrderServiceError(
        "Only the order note can be changed for this trade offer.",
        422,
      );
    }
    if (body.memberNote === undefined) {
      throw new OrderServiceError("No changes to save.", 422);
    }
    await prisma.order.update({
      where: { id: order.id },
      data: { memberNote: newNote },
    });
    return { ref: order.id };
  }

  if (!order.batch || !order.batchId) {
    throw new OrderServiceError(ORDER_EDIT_BLOCKED_MESSAGE, 422);
  }

  const batch = order.batch;
  const isMtoSlice = batch.mode === "made_to_order" && batch.sourceOfferingBatchId != null;
  const isBatchMode = batch.mode === "batch";

  if (body.offeringBatchId !== undefined && !isMtoSlice) {
    throw new OrderServiceError(
      "Pickup location can only be changed on made-to-order orders.",
      422,
    );
  }

  if (body.pickupLocalDate !== undefined && !isMtoSlice) {
    throw new OrderServiceError(
      "Pickup date can only be changed on made-to-order orders.",
      422,
    );
  }

  const currentOfferingId = isMtoSlice
    ? batch.sourceOfferingBatchId!
    : null;
  const currentPickupLocalDate = isMtoSlice
    ? pickupLocalDateForBatch(batch)
    : null;

  if (isMtoSlice && !currentPickupLocalDate) {
    throw new OrderServiceError("Order has no pickup date.", 422);
  }

  const targetOfferingId =
    body.offeringBatchId ?? currentOfferingId ?? undefined;
  const targetPickupLocalDate =
    body.pickupLocalDate ?? currentPickupLocalDate ?? undefined;

  if (isMtoSlice && (!targetOfferingId || !targetPickupLocalDate)) {
    throw new OrderServiceError("Invalid MTO order state.", 422);
  }

  const qtyChanged = newQty !== currentQty;
  const noteChanged = newNote !== order.memberNote;
  const pickupDateChanged =
    isMtoSlice && targetPickupLocalDate !== currentPickupLocalDate;
  const locationChanged =
    isMtoSlice &&
    body.offeringBatchId !== undefined &&
    targetOfferingId !== currentOfferingId;

  const batchIdChanged = pickupDateChanged || locationChanged;

  if (!qtyChanged && !noteChanged && !batchIdChanged) {
    throw new OrderServiceError("No changes to save.", 422);
  }

  if (isBatchMode && batchIdChanged) {
    throw new OrderServiceError(
      "Pickup date or location cannot be changed for this order.",
      422,
    );
  }

  if (
    body.offeringBatchId !== undefined &&
    body.pickupLocalDate !== undefined &&
    body.pickupLocalDate !== currentPickupLocalDate
  ) {
    throw new OrderServiceError(
      "Pickup location can only be switched on the same pickup day.",
      422,
    );
  }

  if (isBatchMode && qtyChanged) {
    const available = await resolveEffectiveBatchAvailableQuantity(
      batch.creationEventId,
      batch.availableQuantity,
    );
    if (available != null && newQty > currentQty + available) {
      throw new OrderServiceError(
        `Only ${currentQty + available} available.`,
        409,
      );
    }
  }

  const notifyFlags: OrderUpdatedChangeFlags = {
    quantity: qtyChanged,
    pickupDate: pickupDateChanged,
    pickupLocation: locationChanged,
  };

  let targetBatchId = order.batchId;

  try {
  await prisma.$transaction(async (tx) => {
    const stillOrdered = await tx.order.findFirst({
      where: { id: order.id, status: "ordered" },
      select: { id: true },
    });
    if (!stillOrdered) {
      throw new OrderServiceError(ORDER_EDIT_BLOCKED_MESSAGE, 422);
    }

    if (isBatchMode && qtyChanged) {
      const delta = newQty - currentQty;
      if (delta > 0) {
        await reserveBatchStock(tx, {
          batchId: batch.id,
          quantity: delta,
          now,
        });
      } else if (delta < 0) {
        await releaseBatchStock(tx, batch.id, -delta);
      }
    }

    if (isMtoSlice && targetOfferingId && targetPickupLocalDate) {
      const offeringMovedOrDateChanged =
        pickupDateChanged || locationChanged;

      if (offeringMovedOrDateChanged) {
        if (body.offeringBatchId !== undefined && locationChanged) {
          await assertRovingSiblingOfferingInTx(
            tx,
            batch.creationEventId,
            currentOfferingId!,
            body.offeringBatchId,
            now,
          );
        }

        if (pickupDateChanged) {
          await releaseMtoDayCapForOrderBatch(tx, order.batchId!, currentQty);
        } else if (qtyChanged) {
          await adjustMtoDayCapDeltaInTx(
            tx,
            await loadMtoOfferingInTx(tx, currentOfferingId!),
            currentPickupLocalDate!,
            newQty - currentQty,
          );
        }

        if (pickupDateChanged) {
          const lockedOffering = await lockAndValidateMtoOfferingInTx(
            tx,
            targetOfferingId,
            targetPickupLocalDate,
            newQty,
            now,
          );
          targetBatchId = await materializeMtoSliceAndReserve(
            tx,
            lockedOffering,
            targetPickupLocalDate,
            newQty,
            now,
          );
        } else {
          const lockedOffering = await lockAndValidateMtoOfferingInTx(
            tx,
            targetOfferingId,
            targetPickupLocalDate,
            newQty,
            now,
          );

          if (qtyChanged && locationChanged) {
            await adjustMtoDayCapDeltaInTx(
              tx,
              lockedOffering,
              targetPickupLocalDate,
              newQty - currentQty,
            );
          }

          targetBatchId = await findOrCreateMtoSliceBatch(
            tx,
            lockedOffering,
            targetPickupLocalDate,
            now,
          );
        }

        if (await batchHasActiveBids(tx, targetBatchId)) {
          throw new OrderServiceError(
            "A bid is in progress for this pickup date.",
            409,
          );
        }

        await clearCancelledOrderBatchConflictInTx(
          tx,
          memberId,
          order.producerId,
          targetBatchId,
          order.id,
        );
      } else if (qtyChanged) {
        await adjustMtoDayCapDeltaInTx(
          tx,
          await loadMtoOfferingInTx(tx, currentOfferingId!),
          currentPickupLocalDate!,
          newQty - currentQty,
        );
      }
    }

    let pickupLocationSnapshot: Prisma.InputJsonValue | undefined;
    if (batchIdChanged && targetBatchId !== order.batchId) {
      const targetBatch = await tx.batch.findUnique({
        where: { id: targetBatchId },
        include: { pickupLocation: true },
      });
      if (!targetBatch) {
        throw new OrderServiceError("Could not resolve pickup batch.", 500);
      }
      pickupLocationSnapshot = buildPickupLocationSnapshot(
        targetBatch.pickupLocation,
        targetBatch,
      ) as Prisma.InputJsonValue;
    }

    await tx.orderItem.update({
      where: { id: order.items[0]!.id },
      data: { quantity: newQty },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        memberNote: newNote,
        batchId: batchIdChanged ? targetBatchId : undefined,
        pickupLocationSnapshot,
      },
    });
  });
  } catch (error) {
    if (error instanceof OrderServiceError) throw error;
    if (error instanceof BatchStockError) {
      throw new OrderServiceError(error.message, error.status);
    }
    throw error;
  }

  const shouldNotifyProducer =
    notifyFlags.quantity || notifyFlags.pickupDate || notifyFlags.pickupLocation;

  if (shouldNotifyProducer) {
    await dispatchOrderUpdatedNotification({
      orderId: order.id,
      producerId: order.producerId,
      memberId,
      batchId: targetBatchId,
      changes: notifyFlags,
    }).catch((error) => {
      console.error("order updated notification failed", error);
    });
  }

  return { ref: order.id };
}