export class QueueServiceError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status = 422, details?: unknown) {
    super(message);
    this.name = "QueueServiceError";
    this.status = status;
    this.details = details;
  }
}