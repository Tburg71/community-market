import type { Prisma } from "@prisma/client";

/**
 * Locks active queue rows for a product and returns the next FIFO position (UC-SC-100).
 */
export async function assignNextQueuePosition(
  tx: Prisma.TransactionClient,
  productId: string,
): Promise<number> {
  // Serialize concurrent joins when the queue is empty (FOR UPDATE on zero rows is a no-op).
  await tx.$queryRaw`SELECT id FROM product WHERE id = ${productId} FOR UPDATE`;

  const rows = await tx.$queryRaw<Array<{ position: number }>>`
    SELECT position
    FROM queue_entry
    WHERE product_id = ${productId}
      AND status::text IN ('waiting', 'notified')
    FOR UPDATE
  `;

  let max = 0;
  for (const row of rows) {
    if (row.position > max) {
      max = row.position;
    }
  }
  return max + 1;
}