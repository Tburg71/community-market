export class OrderServiceError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status = 422, details?: unknown) {
    super(message);
    this.name = "OrderServiceError";
    this.status = status;
    this.details = details;
  }
}