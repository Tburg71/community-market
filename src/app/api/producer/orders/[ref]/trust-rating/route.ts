import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";
import { z } from "zod";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { submitOrderTrustRating } from "@/lib/trust/submit-trust-rating";
import { TrustRatingError } from "@/lib/trust/trust-rating-errors";

const bodySchema = z.object({
  score: z.number().int().min(1).max(5),
  feedbackText: z.string().max(1000).nullable().optional(),
});

type RouteContext = { params: Promise<{ ref: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid rating", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  try {
    const result = await submitOrderTrustRating(auth.userId, ref, parsed.data);
    return NextResponse.json({ rating: result }, { status: 201 });
  } catch (error) {
    if (error instanceof TrustRatingError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("producer trust rating submit error", error);
    return NextResponse.json({ error: "Could not submit rating" }, { status: 500 });
  }
}