import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { AuctionServiceError } from "@/lib/auction/errors";
import {
  cancelProducerAuction,
  patchProducerAuction,
} from "@/lib/auction/service";
import {
  parseCancelAuctionBody,
  parsePatchAuctionBody,
} from "@/lib/auction/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = parsePatchAuctionBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const auction = await patchProducerAuction(auth.userId, id, parsed.value);
    return NextResponse.json({ auction });
  } catch (error) {
    if (error instanceof AuctionServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("auctions PATCH failed", error);
    return NextResponse.json({ error: "Could not update bid" }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const json: unknown = await request.json().catch(() => ({}));
  const parsed = parseCancelAuctionBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const auction = await cancelProducerAuction(
      auth.userId,
      id,
      parsed.value.reason,
    );
    return NextResponse.json({ auction });
  } catch (error) {
    if (error instanceof AuctionServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("auctions DELETE failed", error);
    return NextResponse.json({ error: "Could not cancel bid" }, { status: 500 });
  }
}