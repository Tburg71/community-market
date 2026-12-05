import type { SettledAmountInput } from "./mark-order-picked-up";
import { OrderServiceError } from "./order-errors";

export function parseSettledAmountBody(json: unknown): SettledAmountInput {
  if (typeof json !== "object" || json === null) {
    throw new OrderServiceError("Invalid request body", 422);
  }
  const body = json as Record<string, unknown>;
  const mode = body.mode;
  if (mode === "as_confirmed") {
    return { kind: "as_confirmed" };
  }
  if (mode === "different_amount") {
    const amountCents = body.amountCents;
    if (typeof amountCents !== "number") {
      throw new OrderServiceError("amountCents is required", 422);
    }
    const settledNotes =
      typeof body.settledNotes === "string" ? body.settledNotes
      : body.settledNotes === null ? null
      : undefined;
    return {
      kind: "different_amount",
      amountCents,
      settledNotes: settledNotes ?? null,
    };
  }
  throw new OrderServiceError(
    "mode must be as_confirmed or different_amount",
    422,
  );
}