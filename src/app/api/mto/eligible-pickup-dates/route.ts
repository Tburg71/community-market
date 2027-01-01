import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { loadCase3EligiblePickupDatesByAnchorBatchId } from "@/lib/batch/case3-eligible-pickup-dates-service";
import { findCase3Pool } from "@/lib/batch/case3-pool";
import {
  loadMtoEligiblePickupDatesByOfferingId,
  loadMtoEligiblePickupDatesByProduct,
} from "@/lib/batch/mto-eligible-pickup-dates-service";
import { prisma } from "@/lib/db";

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

function jsonFromResult(
  result:
    | Awaited<ReturnType<typeof loadMtoEligiblePickupDatesByOfferingId>>
    | Awaited<ReturnType<typeof loadMtoEligiblePickupDatesByProduct>>,
) {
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
    offeringBatchId,
    earliestDate,
    horizonEndDate,
    maxPickupDaysAhead,
    quantity,
  } = result.data;

  return NextResponse.json({
    offeringBatchId,
    quantity,
    earliestDate,
    horizonEndDate,
    maxPickupDaysAhead,
    defaultDate,
    eligibleDates,
    disabledReasons,
  });
}

export async function GET(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const quantity = parseQuantity(searchParams);
  if (quantity == null) {
    return NextResponse.json(
      { error: "quantity must be a positive integer" },
      { status: 400 },
    );
  }

  const excludeOrderId = searchParams.get("excludeOrderId")?.trim() || undefined;
  const eligibleOptions =
    excludeOrderId != null
      ? { excludeOrderId, memberId: auth.userId }
      : undefined;

  const offeringBatchId = searchParams.get("offeringBatchId");
  const anchorBatchId = searchParams.get("anchorBatchId");
  const batchIdParam = anchorBatchId ?? offeringBatchId;
  if (batchIdParam) {
    const batch = await prisma.batch.findUnique({
      where: { id: batchIdParam },
      select: { creationEventId: true },
    });
    const case3Pool = batch
      ? await findCase3Pool(batch.creationEventId)
      : null;
    if (case3Pool) {
      const case3Result = await loadCase3EligiblePickupDatesByAnchorBatchId(
        batchIdParam,
        quantity,
      );
      if (case3Result.kind === "not_found") {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      if (case3Result.kind === "validation") {
        return NextResponse.json({ error: case3Result.message }, { status: 422 });
      }
      if (case3Result.kind === "not_accepting") {
        return NextResponse.json(
          { error: case3Result.message, code: "offering_not_accepting" },
          { status: 422 },
        );
      }
      if (case3Result.kind === "ok") {
        return NextResponse.json({
          offeringBatchId: case3Result.data.anchorBatchId,
          quantity: case3Result.data.quantity,
          earliestDate: case3Result.data.earliestDate,
          horizonEndDate: case3Result.data.horizonEndDate,
          maxPickupDaysAhead: case3Result.data.maxPickupDaysAhead,
          defaultDate: case3Result.data.defaultDate,
          eligibleDates: case3Result.data.eligibleDates,
          disabledReasons: case3Result.data.disabledReasons,
          case3ReadyNow: true,
        });
      }
      return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
    }

    const result = await loadMtoEligiblePickupDatesByOfferingId(
      batchIdParam,
      quantity,
      undefined,
      eligibleOptions,
    );
    return jsonFromResult(result);
  }

  const productId = searchParams.get("productId");
  const pickupLocationId = searchParams.get("pickupLocationId");
  if (productId && pickupLocationId) {
    const result = await loadMtoEligiblePickupDatesByProduct(
      productId,
      pickupLocationId,
      quantity,
      undefined,
      eligibleOptions,
    );
    return jsonFromResult(result);
  }

  return NextResponse.json(
    {
      error:
        "offeringBatchId or (productId and pickupLocationId) is required",
    },
    { status: 400 },
  );
}