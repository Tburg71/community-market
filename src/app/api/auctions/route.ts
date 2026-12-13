import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { AuctionServiceError } from "@/lib/auction/errors";
import { createProducerAuction } from "@/lib/auction/service";
import { parseCreateAuctionBody } from "@/lib/auction/validation";

export async function POST(request: Request) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseCreateAuctionBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const auction = await createProducerAuction(auth.userId, parsed.value);
    return NextResponse.json({ auction }, { status: 201 });
  } catch (error) {
    if (error instanceof AuctionServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("auctions POST failed", error);
    return NextResponse.json({ error: "Could not create bid" }, { status: 500 });
  }
}