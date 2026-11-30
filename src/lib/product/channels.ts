import type { Prisma } from "@prisma/client";

export type ChannelInput = {
  priceCents?: number | null;
  acceptTrade?: boolean;
  auctionEnabled?: boolean;
};

export function buildProductChannelRows(
  productId: string,
  input: ChannelInput,
): Prisma.ProductChannelCreateManyInput[] {
  const rows: Prisma.ProductChannelCreateManyInput[] = [];
  const hasBuyNow = input.priceCents != null && input.priceCents > 0;
  rows.push({
    productId,
    channel: "buy_now",
    enabled: hasBuyNow,
    config: hasBuyNow ? { price_cents: input.priceCents } : {},
  });
  rows.push({
    productId,
    channel: "trade",
    enabled: Boolean(input.acceptTrade),
    config: {},
  });
  rows.push({
    productId,
    channel: "auction",
    enabled: Boolean(input.auctionEnabled),
    config: {},
  });
  return rows;
}

export async function replaceProductChannels(
  tx: Prisma.TransactionClient,
  productId: string,
  input: ChannelInput,
) {
  await tx.productChannel.deleteMany({ where: { productId } });
  await tx.productChannel.createMany({
    data: buildProductChannelRows(productId, input),
  });
}