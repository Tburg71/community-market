export type OwnTrustRatingDto = {
  score: number;
  feedbackText: string | null;
  submittedAt: string;
};

export type CounterpartyTrustRatingDto = {
  score: number;
  feedbackText: string | null;
};

export type OrderTrustRatingStateDto = {
  eligible: boolean;
  windowOpen: boolean;
  windowClosesAt: string | null;
  counterpartyDisplayName: string;
  myRating: OwnTrustRatingDto | null;
  counterpartyRating: CounterpartyTrustRatingDto | null;
  revealed: boolean;
  canSubmit: boolean;
};