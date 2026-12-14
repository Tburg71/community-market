import type { CancelBatchResult } from "@/lib/batch/batch-control";
import { cancelBatchById } from "@/lib/batch/batch-control";
import { BatchServiceError } from "@/lib/batch/service";
import { prisma } from "@/lib/db";
import { logAdminAction } from "@/lib/admin/log-admin-action";
import { validateAdminReason } from "@/lib/admin/user-management/validate";
import { deleteProduct, patchProduct } from "@/lib/product/service";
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

export async function adminSetProductStatus(input: {
  adminId: string;
  productId: string;
  status: "active" | "paused";
  reason: string;
}): Promise<ServiceOk<{ productId: string; status: "active" | "paused" }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const existing = await prisma.product.findUnique({
    where: { id: input.productId },
    select: { id: true, producerId: true, status: true },
  });
  if (!existing) {
    return { ok: false, status: 404, error: "Product not found" };
  }

  if (input.status === "paused" && existing.status === "draft") {
    return {
      ok: false,
      status: 422,
      error: "Draft products cannot be paused; they are not visible to buyers",
    };
  }

  if (existing.status !== "active" && existing.status !== "paused") {
    return {
      ok: false,
      status: 422,
      error: "Only active or paused products can change status from admin",
    };
  }

  try {
    const updated = await patchProduct(existing.producerId, input.productId, {
      status: input.status,
    });
    if (!updated) {
      return { ok: false, status: 404, error: "Product not found" };
    }

    if (updated.status === existing.status) {
      return {
        ok: true,
        data: { productId: input.productId, status: input.status },
      };
    }

    await logAdminAction({
      adminId: input.adminId,
      action: "other",
      targetPersonId: existing.producerId,
      targetEntityType: "product",
      targetEntityId: input.productId,
      reason: input.reason,
    });

    return {
      ok: true,
      data: { productId: input.productId, status: input.status },
    };
  } catch (error) {
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof (error as { status: unknown }).status === "number"
        ? (error as { status: number }).status
        : 500;
    const message =
      error instanceof Error ? error.message : "Could not update product";
    if (status !== 500) {
      return { ok: false, status, error: message };
    }
    throw error;
  }
}

export async function adminDeleteProduct(input: {
  adminId: string;
  productId: string;
  reason: string;
}): Promise<ServiceOk<{ productId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    select: { id: true, producerId: true },
  });
  if (!product) {
    return { ok: false, status: 404, error: "Product not found" };
  }

  const result = await deleteProduct(product.producerId, input.productId);
  if (!result.ok) {
    const message =
      result.status === 409 ? result.error : "Could not delete product";
    return { ok: false, status: result.status, error: message };
  }

  await logAdminAction({
    adminId: input.adminId,
    action: "entity_removal",
    targetPersonId: product.producerId,
    targetEntityType: "product",
    targetEntityId: input.productId,
    reason: input.reason,
  });

  return { ok: true, data: { productId: input.productId } };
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