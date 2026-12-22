import type { OrderStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { listProducerOrders } from "@/lib/order/producer-order-service";

const STATUS_FILTERS: Array<OrderStatus | "all"> = [
  "all",
  "ordered",
  "ready",
  "picked_up",
  "cancelled",
];

function parseStatusFilter(value: string | null): OrderStatus | "all" {
  if (!value || value === "all") return "all";
  if (STATUS_FILTERS.includes(value as OrderStatus)) {
    return value as OrderStatus;
  }
  return "all";
}

export async function GET(request: Request) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const status = parseStatusFilter(url.searchParams.get("status"));
  const batchId = url.searchParams.get("batchId")?.trim() || undefined;

  const result = await listProducerOrders(auth.userId, status, { batchId });
  return NextResponse.json(result);
}