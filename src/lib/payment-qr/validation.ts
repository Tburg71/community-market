import { PaymentQrPlatform } from "@prisma/client";
import { z } from "zod";

import { PAYMENT_QR_HANDLE_MAX_LENGTH } from "./constants";

function optionalText(max: number) {
  return z
    .string()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => {
      if (value == null) return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    });
}

export const createPaymentQrBodySchema = z.object({
  mediaUploadId: z.string().min(1),
  platform: z.nativeEnum(PaymentQrPlatform),
  handle: optionalText(PAYMENT_QR_HANDLE_MAX_LENGTH),
  label: optionalText(120),
  note: optionalText(400),
});

export type CreatePaymentQrBody = z.infer<typeof createPaymentQrBodySchema>;