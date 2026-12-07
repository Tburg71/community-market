import { BidServiceError } from "./errors";
import { isBidBelowReserve, minimumBidCents } from "./minimum";
import {
  BID_BELOW_RESERVE_MESSAGE,
  bidBelowMinimumMessage,
  bidRaceMessage,
  formatBidMoney,
} from "./types";

export function validateBidAmount(input: {
  amountCents: number;
  currentHighCents: number | null;
  reserveCents: number | null;
  incrementCents: number;
}): void {
  if (
    isBidBelowReserve({
      amountCents: input.amountCents,
      currentHighCents: input.currentHighCents,
      reserveCents: input.reserveCents,
    })
  ) {
    const reserveLabel = formatBidMoney(input.reserveCents!);
    throw new BidServiceError(
      `${BID_BELOW_RESERVE_MESSAGE} ${reserveLabel}.`,
      409,
    );
  }

  const minimum = minimumBidCents({
    currentHighCents: input.currentHighCents,
    reserveCents: input.reserveCents,
    incrementCents: input.incrementCents,
  });

  if (input.amountCents >= minimum) {
    return;
  }

  if (
    input.currentHighCents != null &&
    input.amountCents <= input.currentHighCents
  ) {
    throw new BidServiceError(bidRaceMessage(input.currentHighCents), 409);
  }

  throw new BidServiceError(
    bidBelowMinimumMessage(minimum, input.currentHighCents),
    409,
  );
}