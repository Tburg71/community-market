import { NextResponse } from "next/server";
import { z } from "zod";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import {
  getOrCreateProducerOnboarding,
  isValidWizardStep,
  markWizardStepComplete,
  recordWizardSkip,
  serializeOnboarding,
} from "@/lib/producer-onboarding/service";

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("skip") }),
  z.object({
    action: z.literal("complete_step"),
    step: z.number().int(),
  }),
]);

export async function GET() {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const row = await getOrCreateProducerOnboarding(authResult.userId);
  return NextResponse.json({ onboarding: serializeOnboarding(row) });
}

export async function PATCH(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  if (parsed.data.action === "skip") {
    const state = await recordWizardSkip(authResult.userId);
    return NextResponse.json({ onboarding: state });
  }

  if (!isValidWizardStep(parsed.data.step)) {
    return NextResponse.json({ error: "Invalid step" }, { status: 422 });
  }

  const state = await markWizardStepComplete(
    authResult.userId,
    parsed.data.step,
  );
  return NextResponse.json({ onboarding: state });
}