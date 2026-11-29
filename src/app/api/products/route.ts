import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { prisma } from "@/lib/db";
import { parseWizardProductBody } from "@/lib/product/wizard-product-validation";

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseWizardProductBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const {
    name,
    description,
    grouping,
    sizeValue,
    sizeUnit,
    sizeUnitNote,
    priceCents,
    acceptTrade,
  } = parsed.value;

  const hasBuyNow = priceCents != null && priceCents > 0;

  try {
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          producerId: authResult.userId,
          name,
          description,
          grouping,
          sizeValue: new Prisma.Decimal(sizeValue),
          sizeUnit,
          sizeUnitNote,
          status: "active",
        },
      });

      const channelRows: Prisma.ProductChannelCreateManyInput[] = [];
      if (hasBuyNow) {
        channelRows.push({
          productId: created.id,
          channel: "buy_now",
          enabled: true,
          config: { price_cents: priceCents },
        });
      }
      if (acceptTrade) {
        channelRows.push({
          productId: created.id,
          channel: "trade",
          enabled: true,
          config: {},
        });
      }
      if (channelRows.length > 0) {
        await tx.productChannel.createMany({ data: channelRows });
      }

      return created;
    });

    return NextResponse.json(
      {
        product: {
          id: product.id,
          name: product.name,
          grouping: product.grouping,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("products POST failed", error);
    return NextResponse.json(
      { error: "Could not create product" },
      { status: 500 },
    );
  }
}