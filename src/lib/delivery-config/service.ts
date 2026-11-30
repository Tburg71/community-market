import { Prisma } from "@prisma/client";

import {
  deliveryDefaultsForNewProduct,
  productInheritsProducerDeliveryDefaults,
} from "@/lib/delivery-config/inheritance";
import {
  serializeDeliveryConfig,
  type DeliveryConfigDto,
} from "@/lib/delivery-config/serialize";
import type { DeliveryConfigPatchBody } from "@/lib/delivery-config/validation";
import { prisma } from "@/lib/db";

export async function getProducerDeliveryConfig(
  producerId: string,
): Promise<DeliveryConfigDto> {
  const row = await prisma.producerDeliveryConfig.findUnique({
    where: { producerId },
  });
  return serializeDeliveryConfig(row);
}

export async function getDeliveryDefaultsForNewProduct(producerId: string) {
  const config = await getProducerDeliveryConfig(producerId);
  return deliveryDefaultsForNewProduct(config);
}

export async function patchProducerDeliveryConfig(
  producerId: string,
  body: DeliveryConfigPatchBody,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.producerDeliveryConfig.findUnique({
      where: { producerId },
    });
    const previous = serializeDeliveryConfig(existing);

    const data: Prisma.ProducerDeliveryConfigUpdateInput = {};
    if (body.deliveryAvailableDefault !== undefined) {
      data.deliveryAvailableDefault = body.deliveryAvailableDefault;
    }
    if (body.deliveryRadiusZips !== undefined) {
      data.deliveryRadiusZips =
        body.deliveryRadiusZips === null
          ? Prisma.DbNull
          : (body.deliveryRadiusZips as Prisma.InputJsonValue);
    }
    if (body.deliveryFeeCents !== undefined) {
      data.deliveryFeeCents = body.deliveryFeeCents;
    }

    const row = await tx.producerDeliveryConfig.upsert({
      where: { producerId },
      create: {
        producerId,
        deliveryAvailableDefault:
          body.deliveryAvailableDefault ?? false,
        deliveryRadiusZips:
          body.deliveryRadiusZips === undefined
            ? undefined
            : body.deliveryRadiusZips === null
              ? Prisma.DbNull
              : (body.deliveryRadiusZips as Prisma.InputJsonValue),
        deliveryFeeCents:
          body.deliveryFeeCents === undefined ? null : body.deliveryFeeCents,
      },
      update: data,
    });

    const next = serializeDeliveryConfig(row);

    if (
      body.deliveryAvailableDefault !== undefined &&
      body.deliveryAvailableDefault !== previous.deliveryAvailableDefault
    ) {
      const products = await tx.product.findMany({
        where: { producerId },
        select: {
          id: true,
          deliveryAvailable: true,
          deliveryRadiusZipsOverride: true,
          deliveryFeeCentsOverride: true,
        },
      });
      const inheritingIds = products
        .filter((p) =>
          productInheritsProducerDeliveryDefaults(
            p,
            previous.deliveryAvailableDefault,
          ),
        )
        .map((p) => p.id);
      if (inheritingIds.length > 0) {
        await tx.product.updateMany({
          where: { id: { in: inheritingIds } },
          data: { deliveryAvailable: next.deliveryAvailableDefault },
        });
      }
    }

    return next;
  });
}