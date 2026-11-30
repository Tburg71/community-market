import { prisma } from "@/lib/db";

export async function countReadyProductMediaForProducer(
  producerId: string,
  productId?: string | null,
): Promise<{ images: number; videos: number }> {
  const uploads = await prisma.mediaUpload.findMany({
    where: {
      personId: producerId,
      status: { in: ["pending", "processing", "ready"] },
      kind: { in: ["image", "video"] },
      OR: productId
        ? [{ productId: null }, { productId }]
        : [{ productId: null }],
    },
    select: { kind: true },
  });

  let images = 0;
  let videos = 0;
  for (const row of uploads) {
    if (row.kind === "image") images += 1;
    if (row.kind === "video") videos += 1;
  }
  return { images, videos };
}