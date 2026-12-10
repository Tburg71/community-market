import { prisma } from "@/lib/db";
import { dispatchKeywordProductCreatedAlerts } from "@/lib/keyword-alert/sms-dispatch";

export async function dispatchProductCreatedKeywordAlerts(input: {
  productId: string;
  productName: string;
  grouping: "food" | "livestock";
  producerId: string;
}): Promise<number> {
  const producer = await prisma.person.findUnique({
    where: { id: input.producerId },
    select: {
      displayName: true,
      postalCode: true,
      pickupLocations: {
        where: { status: "active" },
        take: 1,
        select: { city: true, postalCode: true },
      },
    },
  });
  if (!producer) return 0;

  const location = producer.pickupLocations[0];
  const city = location?.city ?? "Local";
  const postalCode =
    location?.postalCode ?? producer.postalCode?.trim() ?? "00000";

  return dispatchKeywordProductCreatedAlerts({
    productId: input.productId,
    productName: input.productName,
    grouping: input.grouping,
    producerId: input.producerId,
    producerDisplayName: producer.displayName,
    producerCity: city,
    producerPostalCode: postalCode,
  });
}