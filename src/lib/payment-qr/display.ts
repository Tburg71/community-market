import type { PaymentQrPlatform } from "@prisma/client";

import { paymentQrPlatformLabel } from "@/lib/order/order-member-display";

export function formatPaymentAcceptsLine(
  platforms: PaymentQrPlatform[],
): string | null {
  const labels = [
    ...new Set(platforms.map((platform) => paymentQrPlatformLabel(platform))),
  ];
  if (labels.length === 0) {
    return null;
  }
  return `Accepts: ${labels.join(", ")}`;
}