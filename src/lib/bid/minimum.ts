/**
 * Minimum acceptable bid in cents for an open auction.
 */
export function minimumBidCents(input: {
  currentHighCents: number | null;
  reserveCents: number | null;
  incrementCents: number;
}): number {
  const { currentHighCents, reserveCents, incrementCents } = input;

  if (currentHighCents != null) {
    return currentHighCents + incrementCents;
  }

  if (reserveCents != null && reserveCents > 0) {
    return reserveCents;
  }

  return 1;
}

export function isBidBelowReserve(input: {
  amountCents: number;
  currentHighCents: number | null;
  reserveCents: number | null;
}): boolean {
  if (input.currentHighCents != null) {
    return false;
  }
  if (input.reserveCents == null) {
    return false;
  }
  return input.amountCents < input.reserveCents;
}