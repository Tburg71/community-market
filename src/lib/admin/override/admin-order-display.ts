export function totalOrderItemQuantity(
  items: Array<{ quantity: number }>,
): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

/** List row product line: name plus purchased quantity (A7 / P13 parity). */
export function formatAdminOrderProductSummary(
  productName: string,
  quantity: number,
): string {
  return `${productName} · Qty ${quantity}`;
}