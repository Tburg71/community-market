export type ProducerCapacityErrorCode =
  | "producer_active_product_cap"
  | "producer_batch_cap";

export class ProducerCapacityError extends Error {
  readonly code: ProducerCapacityErrorCode;
  readonly limit: number;
  readonly count: number;
  readonly elevated: boolean;

  constructor(input: {
    code: ProducerCapacityErrorCode;
    limit: number;
    count: number;
    elevated: boolean;
    message: string;
  }) {
    super(input.message);
    this.name = "ProducerCapacityError";
    this.code = input.code;
    this.limit = input.limit;
    this.count = input.count;
    this.elevated = input.elevated;
  }

  toJson(): {
    error: string;
    code: ProducerCapacityErrorCode;
    limit: number;
    count: number;
    elevated: boolean;
  } {
    return {
      error: this.message,
      code: this.code,
      limit: this.limit,
      count: this.count,
      elevated: this.elevated,
    };
  }

  static activeProductCap(input: {
    limit: number;
    count: number;
    elevated: boolean;
  }): ProducerCapacityError {
    return new ProducerCapacityError({
      code: "producer_active_product_cap",
      limit: input.limit,
      count: input.count,
      elevated: input.elevated,
      message: `Active product limit reached (${input.count}/${input.limit}). Pause a listing or contact us to upgrade.`,
    });
  }

  static batchCap(input: {
    limit: number;
    count: number;
    elevated: boolean;
  }): ProducerCapacityError {
    return new ProducerCapacityError({
      code: "producer_batch_cap",
      limit: input.limit,
      count: input.count,
      elevated: input.elevated,
      message: `Batch limit reached for this product (${input.count}/${input.limit}). Complete or cancel a batch before creating another.`,
    });
  }
}

export function isProducerCapacityError(
  error: unknown,
): error is ProducerCapacityError {
  return error instanceof ProducerCapacityError;
}