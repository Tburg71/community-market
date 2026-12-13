import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { parsePickupLocationId } from "@/lib/pickup-location/route-params";
import {
  countActiveProductsForLocations,
  findActiveBatchesForLocation,
  getOwnedPickupLocation,
} from "@/lib/pickup-location/service";
import { serializePickupLocation } from "@/lib/pickup-location/serialize";
import { parsePickupLocationPatch } from "@/lib/pickup-location/validation";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id: rawId } = await context.params;
  const id = parsePickupLocationId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const location = await getOwnedPickupLocation(id, authResult.userId);
  if (!location) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const counts = await countActiveProductsForLocations([location.id]);
  return NextResponse.json({
    location: serializePickupLocation(
      location,
      counts.get(location.id) ?? 0,
    ),
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id: rawId } = await context.params;
  const id = parsePickupLocationId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const existing = await getOwnedPickupLocation(id, authResult.userId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = parsePickupLocationPatch(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const data: Prisma.PickupLocationUpdateInput = {};
  const v = parsed.value;
  if (v.label !== undefined) data.label = v.label;
  if (v.streetAddress !== undefined) data.streetAddress = v.streetAddress;
  if (v.city !== undefined) data.city = v.city;
  if (v.state !== undefined) data.state = v.state;
  if (v.postalCode !== undefined) data.postalCode = v.postalCode;
  if (v.notes !== undefined) data.notes = v.notes;
  if (v.pickupHours !== undefined) {
    data.pickupHours = v.pickupHours as Prisma.InputJsonValue;
  }

  try {
    const updated = await prisma.pickupLocation.update({
      where: { id },
      data,
    });
    const counts = await countActiveProductsForLocations([updated.id]);
    return NextResponse.json({
      location: serializePickupLocation(
        updated,
        counts.get(updated.id) ?? 0,
      ),
    });
  } catch (error) {
    logApiRouteError("pickup-locations PATCH failed", error);
    return NextResponse.json(
      { error: "Could not update pickup location" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id: rawId } = await context.params;
  const id = parsePickupLocationId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const existing = await getOwnedPickupLocation(id, authResult.userId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (existing.status === "removed") {
    return NextResponse.json({ ok: true, alreadyRemoved: true });
  }

  const activeBatches = await findActiveBatchesForLocation(id);
  if (activeBatches.length > 0) {
    return NextResponse.json(
      {
        error: "Location is used by active batches",
        code: "ACTIVE_BATCHES",
        batches: activeBatches,
      },
      { status: 409 },
    );
  }

  const updated = await prisma.pickupLocation.update({
    where: { id },
    data: { status: "removed" },
  });

  return NextResponse.json({
    location: serializePickupLocation(updated, 0),
  });
}