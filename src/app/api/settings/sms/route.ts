import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import {
  getSmsPreferences,
  parseSmsPreferencesPatch,
  patchSmsPreferences,
} from "@/lib/settings/sms-preferences";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const preferences = await getSmsPreferences(auth.userId);
  return NextResponse.json({ preferences });
}

export async function PATCH(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseSmsPreferencesPatch(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const preferences = await patchSmsPreferences(auth.userId, parsed.value);
  return NextResponse.json({ preferences });
}