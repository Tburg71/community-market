import type { PaymentQrPlatform } from "@prisma/client";

import { prisma } from "@/lib/db";
import { primaryQrImageUrl } from "@/lib/payment-qr/qr-image-url";
import { paymentQrPlatformLabel } from "@/lib/order/order-member-display";

import {
  MAX_QRS_PER_PERSON_DEFAULT,
  MAX_QRS_REACHED_MESSAGE,
} from "./constants";
import type { CreatePaymentQrBody } from "./validation";

export type PaymentQrSettingsDto = {
  id: string;
  platform: PaymentQrPlatform;
  platformLabel: string;
  label: string | null;
  handle: string | null;
  note: string | null;
  qrImageUrl: string;
  createdAt: string;
};

async function getMaxQrsPerPerson(): Promise<number> {
  const config = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: { maxQrsPerPerson: true },
  });
  return config?.maxQrsPerPerson ?? MAX_QRS_PER_PERSON_DEFAULT;
}

function serializePaymentQr(row: {
  id: string;
  platform: PaymentQrPlatform;
  label: string | null;
  handle: string | null;
  note: string | null;
  qrImageUrl: string;
  createdAt: Date;
}): PaymentQrSettingsDto {
  return {
    id: row.id,
    platform: row.platform,
    platformLabel: paymentQrPlatformLabel(row.platform),
    label: row.label,
    handle: row.handle,
    note: row.note,
    qrImageUrl: row.qrImageUrl,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listMemberPaymentQrs(
  personId: string,
): Promise<{ qrs: PaymentQrSettingsDto[]; maxQrs: number }> {
  const [qrs, maxQrs] = await Promise.all([
    prisma.paymentQR.findMany({
      where: { personId, status: "active" },
      orderBy: { createdAt: "asc" },
    }),
    getMaxQrsPerPerson(),
  ]);

  return {
    qrs: qrs.map(serializePaymentQr),
    maxQrs,
  };
}

export async function createMemberPaymentQr(
  personId: string,
  body: CreatePaymentQrBody,
): Promise<
  | { ok: true; qr: PaymentQrSettingsDto }
  | { ok: false; status: 404 | 409 | 422; error: string }
> {
  const maxQrs = await getMaxQrsPerPerson();
  const activeCount = await prisma.paymentQR.count({
    where: { personId, status: "active" },
  });
  if (activeCount >= maxQrs) {
    return {
      ok: false,
      status: 409,
      error: MAX_QRS_REACHED_MESSAGE.replace("10", String(maxQrs)),
    };
  }

  const upload = await prisma.mediaUpload.findFirst({
    where: {
      id: body.mediaUploadId,
      personId,
      kind: "qr",
      status: "ready",
    },
  });
  if (!upload) {
    return {
      ok: false,
      status: 422,
      error: "QR image upload is missing or not ready.",
    };
  }

  const qrImageUrl = primaryQrImageUrl(upload.processedUrl, upload.sourceUrl);

  const existingForUpload = await prisma.paymentQR.findFirst({
    where: { personId, qrImageUrl, status: "active" },
    select: { id: true },
  });
  if (existingForUpload) {
    return {
      ok: false,
      status: 409,
      error: "This QR image is already saved.",
    };
  }

  const created = await prisma.paymentQR.create({
    data: {
      personId,
      platform: body.platform,
      label: body.label ?? null,
      handle: body.handle ?? null,
      note: body.note ?? null,
      qrImageUrl,
      status: "active",
    },
  });

  return { ok: true, qr: serializePaymentQr(created) };
}

export async function softDeleteMemberPaymentQr(
  personId: string,
  paymentQrId: string,
): Promise<{ ok: true } | { ok: false; status: 404; error: string }> {
  const qr = await prisma.paymentQR.findFirst({
    where: { id: paymentQrId, personId, status: "active" },
    select: { id: true },
  });
  if (!qr) {
    return { ok: false, status: 404, error: "QR code not found." };
  }

  await prisma.paymentQR.update({
    where: { id: qr.id },
    data: { status: "removed" },
  });

  return { ok: true };
}