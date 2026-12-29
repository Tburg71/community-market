import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import {
  countActiveProductsForLocations,
} from "@/lib/pickup-location/service";
import { serializePickupLocation } from "@/lib/pickup-location/serialize";
import { parsePickupLocationBody } from "@/lib/pickup-location/validation";
import { prisma } from "@/lib/db";

export async function GET() {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const locations = await prisma.pickupLocation.findMany({
    where: { producerId: authResult.userId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  const counts = await countActiveProductsForLocations(
    locations.map((l) => l.id),
  );

  return NextResponse.json({
    locations: locations.map((row) =>
      serializePickupLocation(row, counts.get(row.id) ?? 0),
    ),
  });
}

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parsePickupLocationBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const { label, streetAddress, city, state, postalCode, notes, pickupHours } =
    parsed.value;

  try {
    const created = await prisma.pickupLocation.create({
      data: {
        producerId: authResult.userId,
        label,
        streetAddress,
        city,
        state,
        postalCode,
        notes,
        pickupHours: pickupHours as Prisma.InputJsonValue,
        status: "active",
      },
    });
    return NextResponse.json(
      { location: serializePickupLocation(created, 0) },
      { status: 201 },
    );
  } catch (error) {
    logApiRouteError("pickup-locations POST failed", error);
    return NextResponse.json(
      { error: "Could not create pickup location" },
      { status: 500 },
    );
  }
}