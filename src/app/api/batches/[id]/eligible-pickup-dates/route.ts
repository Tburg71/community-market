import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { loadCase3EligiblePickupDatesByAnchorBatchId } from "@/lib/batch/case3-eligible-pickup-dates-service";
import { loadMtoEligiblePickupDatesByOfferingId } from "@/lib/batch/mto-eligible-pickup-dates-service";
import { findCase3Pool } from "@/lib/batch/case3-pool";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

function parseQuantity(searchParams: URLSearchParams): number | null {
  const raw = searchParams.get("quantity");
  if (raw == null || raw.trim() === "") {
    return 1;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return null;
  }
  return parsed;
}

export async function GET(request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const quantity = parseQuantity(searchParams);
  if (quantity == null) {
    return NextResponse.json(
      { error: "quantity must be a positive integer" },
      { status: 400 },
    );
  }

  const batch = await prisma.batch.findUnique({
    where: { id },
    select: { creationEventId: true },
  });
  const case3Pool = batch
    ? await findCase3Pool(batch.creationEventId)
    : null;

  const result = case3Pool
  ? await loadCase3EligiblePickupDatesByAnchorBatchId(id, quantity)
  : await loadMtoEligiblePickupDatesByOfferingId(id, quantity);
  if (result.kind === "not_found") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (result.kind === "validation") {
    return NextResponse.json({ error: result.message }, { status: 422 });
  }
  if (result.kind === "not_accepting") {
    return NextResponse.json(
      { error: result.message, code: "offering_not_accepting" },
      { status: 422 },
    );
  }
  if (result.kind !== "ok") {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }

  const {
    defaultDate,
    eligibleDates,
    disabledReasons,
    earliestDate,
    horizonEndDate,
    maxPickupDaysAhead,
    quantity: qty,
  } = result.data;

  const offeringBatchId =
    "offeringBatchId" in result.data
      ? result.data.offeringBatchId
      : result.data.anchorBatchId;

  return NextResponse.json({
    offeringBatchId,
    quantity: qty,
    earliestDate,
    horizonEndDate,
    maxPickupDaysAhead,
    defaultDate,
    eligibleDates,
    disabledReasons,
  });
}