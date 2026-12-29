import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api/admin-auth";
import { listPendingProducerApplications } from "@/lib/producer-application/service";

export async function GET() {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const applications = await listPendingProducerApplications();
  return NextResponse.json({ applications });
}