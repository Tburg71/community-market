export const BID_MADE_TO_ORDER_MESSAGE =
  "Bids are not available on made-to-order batches.";

export const BID_EXISTING_OPEN_MESSAGE =
  "This batch already has an open bid.";

export const BID_CONFIRM_WINDOW_MESSAGE =
  "Confirmation window must be between 1 and 24 hours.";

export const BID_QUANTITY_STOCK_MESSAGE = (available: number) =>
  `Quantity exceeds available stock (${available} available).`;

export const BID_INSUFFICIENT_STOCK_MESSAGE =
  "Insufficient available stock.";

export const BID_CHANNEL_DISABLED_MESSAGE =
  "Bids are not enabled for this product. Enable bids on the product first.";

export const BID_CANCEL_REASON_REQUIRED_MESSAGE =
  "A cancellation reason is required.";

export const BID_CANCEL_CLOSED_MESSAGE =
  "This bid has already closed and cannot be cancelled.";

export const BID_PATCH_IMMUTABLE_MESSAGE =
  "This bid can no longer be updated.";

export const BID_CONFIRM_NOT_CLOSED_MESSAGE =
  "This bid has not closed yet.";

export const BID_CONFIRM_EXPIRED_MESSAGE =
  "The confirmation window has ended.";

export const BID_CONFIRM_ALREADY_MESSAGE = "Already confirmed.";

export const BID_CONFIRM_NOT_WINNER_MESSAGE =
  "Only the provisional winner can confirm this bid.";