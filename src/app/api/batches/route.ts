import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { computeWizardBatchSchedule } from "@/lib/batch/compute-wizard-batch";
import { parseWizardBatchBody } from "@/lib/batch/wizard-batch-validation";
import { prisma } from "@/lib/db";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseWizardBatchBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const {
    productId,
    pickupLocationId,
    mode,
    productionQuantity,
    pickupDate,
    closePattern,
  } = parsed.value;

  const [product, location] = await Promise.all([
    prisma.product.findFirst({
      where: { id: productId, producerId: authResult.userId, status: "active" },
    }),
    prisma.pickupLocation.findFirst({
      where: {
        id: pickupLocationId,
        producerId: authResult.userId,
        status: "active",
      },
    }),
  ]);

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  if (!location) {
    return NextResponse.json(
      { error: "Pickup location not found" },
      { status: 404 },
    );
  }

  const pickupHours = parsePickupHoursJson(location.pickupHours);
  if (!pickupHours?.length) {
    return NextResponse.json(
      { error: "Pickup location has invalid hours" },
      { status: 422 },
    );
  }

  const now = new Date();
  let schedule;
  try {
    schedule = computeWizardBatchSchedule({
      pickupDate,
      pickupHours,
      usState: location.state,
      closePattern,
      now,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Invalid batch schedule";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const availableQuantity =
    mode === "batch" ? (productionQuantity ?? null) : null;

  try {
    const batch = await prisma.batch.create({
      data: {
        productId: product.id,
        creationEventId: randomUUID(),
        pickupLocationId: location.id,
        mode,
        productionQuantity:
          mode === "batch" ? productionQuantity! : productionQuantity ?? null,
        availableQuantity,
        openAt: schedule.openAt,
        closeAt: schedule.closeAt,
        readyAt: schedule.readyAt,
        effectivePickupWindow:
          schedule.effectivePickupWindow as Prisma.InputJsonValue,
        status: schedule.status,
      },
    });

    return NextResponse.json(
      {
        batch: {
          id: batch.id,
          status: batch.status,
          openAt: batch.openAt.toISOString(),
          closeAt: batch.closeAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("batches POST failed", error);
    return NextResponse.json(
      { error: "Could not create batch" },
      { status: 500 },
    );
  }
}