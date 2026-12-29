import { NextResponse } from "next/server";

import {
  founderSystemConfigSchema,
  loadFounderSystemConfig,
  updateFounderSystemConfig,
} from "@/lib/system-config/service";
import { requireFounder } from "@/lib/api/admin-auth";

export async function GET() {
  const founderAuth = await requireFounder();
  if (!founderAuth.ok) return founderAuth.response;

  const config = await loadFounderSystemConfig();
  return NextResponse.json(config);
}

export async function PATCH(request: Request) {
  const founderAuth = await requireFounder();
  if (!founderAuth.ok) return founderAuth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = founderSystemConfigSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await updateFounderSystemConfig({
    founderId: founderAuth.adminId,
    patch: parsed.data,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        ...(result.fieldErrors ?
          { details: { fieldErrors: result.fieldErrors } }
        : {}),
      },
      { status: result.status },
    );
  }

  return NextResponse.json(result.data);
}