import type { OrderTrustRating } from "@prisma/client";

import {
  isTrustRatingWindowOpen,
  trustRatingWindowEndsAt,
} from "./trust-rating-window";
import type { OrderTrustRatingStateDto } from "./trust-rating-types";

type BuildTrustViewInput = {
  orderStatus: string;
  pickedUpAt: Date | null;
  windowDays: number;
  now: Date;
  viewerId: string;
  memberId: string;
  producerId: string;
  memberDisplayName: string;
  producerDisplayName: string;
  ratings: Pick<
    OrderTrustRating,
    "raterId" | "rateeId" | "score" | "feedbackText" | "submittedAt" | "voidedAt"
  >[];
};

function activeRatings(
  ratings: BuildTrustViewInput["ratings"],
): BuildTrustViewInput["ratings"] {
  return ratings.filter((r) => r.voidedAt == null);
}

export function buildOrderTrustRatingState(
  input: BuildTrustViewInput,
): OrderTrustRatingStateDto | null {
  const isBuyer = input.viewerId === input.memberId;
  const isProducer = input.viewerId === input.producerId;
  if (!isBuyer && !isProducer) {
    return null;
  }

  if (input.orderStatus !== "picked_up" || !input.pickedUpAt) {
    return {
      eligible: false,
      windowOpen: false,
      windowClosesAt: null,
      counterpartyDisplayName: isBuyer
        ? input.producerDisplayName
        : input.memberDisplayName,
      myRating: null,
      counterpartyRating: null,
      revealed: false,
      canSubmit: false,
    };
  }

  const windowOpen = isTrustRatingWindowOpen(
    input.pickedUpAt,
    input.windowDays,
    input.now,
  );
  const windowClosesAt = trustRatingWindowEndsAt(
    input.pickedUpAt,
    input.windowDays,
  ).toISOString();

  const active = activeRatings(input.ratings);
  const myRow = active.find((r) => r.raterId === input.viewerId) ?? null;
  const counterpartyRow = active.find((r) => r.raterId !== input.viewerId) ?? null;

  const revealed =
    Boolean(myRow && counterpartyRow) ||
    (!windowOpen && (myRow != null || counterpartyRow != null));

  const counterpartyDisplayName = isBuyer
    ? input.producerDisplayName
    : input.memberDisplayName;

  return {
    eligible: true,
    windowOpen,
    windowClosesAt,
    counterpartyDisplayName,
    myRating: myRow
      ? {
          score: myRow.score,
          feedbackText: myRow.feedbackText,
          submittedAt: myRow.submittedAt.toISOString(),
        }
      : null,
    counterpartyRating:
      revealed && counterpartyRow
        ? {
            score: counterpartyRow.score,
            feedbackText: counterpartyRow.feedbackText,
          }
        : null,
    revealed,
    canSubmit: windowOpen && myRow == null,
  };
}