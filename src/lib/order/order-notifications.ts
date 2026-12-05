/**
 * Producer transactional SMS for new orders is deferred to the notifications phase.
 */
export function dispatchOrderCreatedNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  batchId: string | null;
}): void {
  console.info("order created notification (SMS deferred)", input);
}

export function dispatchOrderCancelledNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  batchId: string | null;
  cancelledBy?: "member" | "producer";
  cancelReason?: string;
}): void {
  console.info("order cancelled notification (SMS deferred)", input);
}