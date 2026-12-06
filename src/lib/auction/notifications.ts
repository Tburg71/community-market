/** Bid cancellation SMS is wired in T7; log for now. */
export function dispatchBidCancelledNotification(input: {
  auctionId: string;
  batchId: string;
  reason: string;
  bidsLost: number;
}): void {
  if (input.bidsLost > 0) {
    console.info("bid cancel notifications (SMS deferred)", {
      auctionId: input.auctionId,
      batchId: input.batchId,
      bidsLost: input.bidsLost,
      reason: input.reason,
    });
  }
}