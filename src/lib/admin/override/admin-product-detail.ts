import { prisma } from "@/lib/db";
import { isProductDeleteBlockingStatus } from "@/lib/product/active-batches";
import { serializeProduct } from "@/lib/product/serialize";

const productInclude = {
  channels: true,
  media: { orderBy: { position: "asc" as const } },
  mediaUploads: {
    where: { status: "ready" as const },
    orderBy: { createdAt: "asc" as const },
  },
};

async function activeBatchCount(productId: string): Promise<number> {
  return prisma.batch.count({
    where: {
      productId,
      archivedAt: null,
      status: { in: ["scheduled", "open", "closed", "ready"] },
    },
  });
}

export type AdminProductDetail = ReturnType<typeof serializeProduct> & {
  producerId: string;
  producerName: string;
  canDelete: boolean;
};

export async function loadAdminProductDetail(
  productId: string,
): Promise<AdminProductDetail | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: {
      ...productInclude,
      producer: { select: { id: true, displayName: true } },
    },
  });
  if (!product) return null;

  const [batchStats, blockingBatches] = await Promise.all([
    prisma.batch.groupBy({
      by: ["status"],
      where: { productId, archivedAt: null },
      _count: { _all: true },
    }),
    activeBatchCount(productId),
  ]);

  let batchCount = 0;
  let activeCount = 0;
  for (const row of batchStats) {
    batchCount += row._count._all;
    if (isProductDeleteBlockingStatus(row.status)) {
      activeCount += row._count._all;
    }
  }

  const dto = serializeProduct(product, {
    batchCount,
    activeBatchCount: activeCount,
  });

  return {
    ...dto,
    producerId: product.producer.id,
    producerName: product.producer.displayName,
    canDelete: blockingBatches === 0,
  };
}