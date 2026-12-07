/** New high-bid producer SMS is wired in T7; log for now. */
export function dispatchBidHighNotification(input: {
  auctionId: string;
  batchId: string;
  amountCents: number;
  producerId: string;
}): void {
  console.info("bid high notifications (SMS deferred)", {
    auctionId: input.auctionId,
    batchId: input.batchId,
    amountCents: input.amountCents,
    producerId: input.producerId,
  });
}