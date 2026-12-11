import type { CancelBatchResult } from "@/lib/batch/batch-control";
import { cancelBatchById } from "@/lib/batch/batch-control";
import { BatchServiceError } from "@/lib/batch/service";
import { prisma } from "@/lib/db";
import { logAdminAction } from "@/lib/admin/log-admin-action";
import { validateAdminReason } from "@/lib/admin/user-management/validate";
import { recomputeTrustBadgeTiers } from "@/lib/trust/recompute-trust-badges";

export type ServiceError = { ok: false; status: number; error: string };
export type ServiceOk<T> = { ok: true; data: T };

export async function adminCancelBatch(input: {
  adminId: string;
  batchId: string;
  reason: string;
}): Promise<ServiceOk<CancelBatchResult> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  try {
    const result = await cancelBatchById(input.batchId);
    if (!result.alreadyCancelled) {
      const batch = await prisma.batch.findUnique({
        where: { id: input.batchId },
        select: { product: { select: { producerId: true } } },
      });
      await logAdminAction({
        adminId: input.adminId,
        action: "entity_cancellation",
        targetPersonId: batch?.product.producerId ?? null,
        targetEntityType: "batch",
        targetEntityId: input.batchId,
        reason: input.reason,
      });
    }
    return { ok: true, data: result };
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return { ok: false, status: error.status, error: error.message };
    }
    throw error;
  }
}

export async function adminRemoveProductMedia(input: {
  adminId: string;
  mediaId: string;
  reason: string;
}): Promise<ServiceOk<{ productId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const media = await prisma.productMedia.findUnique({
    where: { id: input.mediaId },
    include: {
      product: { select: { id: true, producerId: true } },
    },
  });

  if (!media) {
    return { ok: false, status: 404, error: "Media not found" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.productMedia.delete({ where: { id: media.id } });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "entity_removal",
        targetPersonId: media.product.producerId,
        targetEntityType: "product",
        targetEntityId: media.product.id,
        reason: input.reason.trim(),
      },
    });
  });

  return { ok: true, data: { productId: media.product.id } };
}

export async function adminRemovePaymentQr(input: {
  adminId: string;
  paymentQrId: string;
  reason: string;
}): Promise<ServiceOk<{ personId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const qr = await prisma.paymentQR.findUnique({
    where: { id: input.paymentQrId },
  });

  if (!qr || qr.status !== "active") {
    return { ok: false, status: 404, error: "Payment QR not found" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.paymentQR.update({
      where: { id: qr.id },
      data: { status: "removed" },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "entity_removal",
        targetPersonId: qr.personId,
        targetEntityType: "person",
        targetEntityId: qr.id,
        reason: input.reason.trim(),
      },
    });
  });

  return { ok: true, data: { personId: qr.personId } };
}

export type VoidTrustTarget = "all" | string;

export async function adminVoidOrderTrustRatings(input: {
  adminId: string;
  orderId: string;
  target: VoidTrustTarget;
  reason: string;
}): Promise<ServiceOk<{ voidedCount: number }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: { id: true, memberId: true, producerId: true },
  });

  if (!order) {
    return { ok: false, status: 404, error: "Order not found" };
  }

  const ratings = await prisma.orderTrustRating.findMany({
    where: { orderId: order.id, voidedAt: null },
  });

  if (ratings.length === 0) {
    return { ok: false, status: 422, error: "No active trust ratings on this order" };
  }

  const toVoid =
    input.target === "all" ?
      ratings
    : ratings.filter((r) => r.id === input.target);

  if (toVoid.length === 0) {
    return { ok: false, status: 404, error: "Trust rating not found or already voided" };
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    for (const rating of toVoid) {
      await tx.orderTrustRating.update({
        where: { id: rating.id },
        data: { voidedAt: now },
      });
      await tx.adminAction.create({
        data: {
          adminId: input.adminId,
          action: "trust_rating_void",
          targetPersonId: rating.rateeId,
          targetEntityType: "order_trust_rating",
          targetEntityId: rating.id,
          reason: input.reason.trim(),
        },
      });
    }
  });

  await recomputeTrustBadgeTiers(now);

  return { ok: true, data: { voidedCount: toVoid.length } };
}