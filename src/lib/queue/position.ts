import type { Prisma } from "@prisma/client";

/**
 * Locks active queue rows for a product and returns the next FIFO position (UC-SC-100).
 */
export async function assignNextQueuePosition(
  tx: Prisma.TransactionClient,
  productId: string,
): Promise<number> {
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