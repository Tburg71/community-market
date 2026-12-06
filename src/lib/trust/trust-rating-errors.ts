export class TrustRatingError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status = 422, details?: unknown) {
    super(message);
    this.name = "TrustRatingError";
    this.status = status;
    this.details = details;
  }
}