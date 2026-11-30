import { prisma } from "@/lib/db";
import { isProductDeleteBlockingStatus } from "@/lib/product/active-batches";

export async function countBlockingBatchesForProduct(
  productId: string,
): Promise<number> {
  return prisma.batch.count({
    where: {
      productId,
      status: { in: ["scheduled", "open", "closed", "ready"] },
    },
  });
}

export async function productDeleteBlocked(
  productId: string,
): Promise<boolean> {
  const count = await countBlockingBatchesForProduct(productId);
  return count > 0;
}

export { isProductDeleteBlockingStatus };