export const BID_ENDED_MESSAGE = "This bid has ended.";
export const BID_OWN_PRODUCT_MESSAGE = "You cannot bid on your own product.";
export const BID_AUCTION_NOT_OPEN_MESSAGE = "This bid is not accepting bids.";
export const BID_BELOW_RESERVE_MESSAGE =
  "This bid is below the reserve price. The producer set a minimum of";

export function bidBelowMinimumMessage(
  minimumCents: number,
  currentHighCents: number | null,
): string {
  const minimumLabel = formatBidMoney(minimumCents);
  if (currentHighCents == null) {
    return `Bids must be at least ${minimumLabel}.`;
  }
  const highLabel = formatBidMoney(currentHighCents);
  return `Bids must be at least ${minimumLabel}. Current high is ${highLabel}.`;
}

export function bidRaceMessage(currentHighCents: number): string {
  const highLabel = formatBidMoney(currentHighCents);
  return `Someone placed a higher bid. Current high is ${highLabel}. Try again.`;
}

export function formatBidMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}