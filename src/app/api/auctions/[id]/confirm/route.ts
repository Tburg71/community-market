import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { confirmAuctionWinWithNotify } from "@/lib/auction/confirm-win";
import { parseConfirmAuctionWinBody } from "@/lib/auction/confirm-validation";
import { AuctionServiceError } from "@/lib/auction/errors";
import { loadMemberBidDetail } from "@/lib/bid/service";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id: auctionId } = await context.params;
  const json: unknown = await request.json().catch(() => ({}));
  const parsed = parseConfirmAuctionWinBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const created = await confirmAuctionWinWithNotify(
      auth.userId,
      auctionId,
      parsed.value,
    );

    const winningBid = await prisma.bid.findFirst({
      where: { auctionId, memberId: auth.userId, status: "won" },
      select: { id: true },
      orderBy: { placedAt: "desc" },
    });
    const bid = winningBid
      ? await loadMemberBidDetail(auth.userId, winningBid.id)
      : null;

    return NextResponse.json({
      order: created.summary,
      orderRef: created.orderId,
      bid,
    });
  } catch (error) {
    if (error instanceof AuctionServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logApiRouteError("auctions confirm POST failed", error);
    return NextResponse.json({ error: "Could not confirm bid" }, { status: 500 });
  }
}