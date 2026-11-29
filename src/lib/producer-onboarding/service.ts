import type { ProducerOnboarding } from "@prisma/client";

import { prisma } from "@/lib/db";

import {
  WIZARD_STEP_COUNT,
  type ProducerOnboardingState,
  type WizardStep,
} from "./types";

export function serializeOnboarding(
  row: ProducerOnboarding,
): ProducerOnboardingState {
  const isComplete =
    row.completedAt != null ||
    (row.step1Complete && row.step2Complete && row.step3Complete);
  return {
    currentStep: clampStep(row.currentStep),
    step1Complete: row.step1Complete,
    step2Complete: row.step2Complete,
    step3Complete: row.step3Complete,
    completedAt: row.completedAt?.toISOString() ?? null,
    lastSkippedAt: row.lastSkippedAt?.toISOString() ?? null,
    isComplete,
  };
}

function clampStep(step: number): WizardStep {
  if (step <= 1) return 1;
  if (step >= 3) return 3;
  return step as WizardStep;
}

export function producerNeedsOnboarding(
  state: ProducerOnboardingState | null,
): boolean {
  if (state == null) return true;
  return !state.isComplete;
}

export async function getOrCreateProducerOnboarding(producerId: string) {
  const existing = await prisma.producerOnboarding.findUnique({
    where: { producerId },
  });
  if (existing) return existing;

  return prisma.producerOnboarding.create({
    data: { producerId },
  });
}

export async function getProducerOnboardingState(
  producerId: string,
): Promise<ProducerOnboardingState | null> {
  const row = await prisma.producerOnboarding.findUnique({
    where: { producerId },
  });
  if (!row) return null;
  return serializeOnboarding(row);
}

export async function markWizardStepComplete(
  producerId: string,
  step: WizardStep,
) {
  const row = await getOrCreateProducerOnboarding(producerId);

  const updates: Partial<ProducerOnboarding> = {};
  if (step === 1) {
    updates.step1Complete = true;
    updates.currentStep = 2;
  } else if (step === 2) {
    updates.step2Complete = true;
    updates.currentStep = 3;
  } else {
    updates.step1Complete = true;
    updates.step2Complete = true;
    updates.step3Complete = true;
    updates.currentStep = 3;
    updates.completedAt = new Date();
  }

  const merged = {
    step1Complete: updates.step1Complete ?? row.step1Complete,
    step2Complete: updates.step2Complete ?? row.step2Complete,
    step3Complete: updates.step3Complete ?? row.step3Complete,
  };

  const allDone =
    merged.step1Complete && merged.step2Complete && merged.step3Complete;

  const updated = await prisma.producerOnboarding.update({
    where: { producerId },
    data: {
      ...updates,
      completedAt: allDone ? (updates.completedAt ?? new Date()) : row.completedAt,
    },
  });

  return serializeOnboarding(updated);
}

/** Skip exits the wizard without advancing completion; current step is unchanged. */
export async function recordWizardSkip(producerId: string) {
  await getOrCreateProducerOnboarding(producerId);
  const updated = await prisma.producerOnboarding.update({
    where: { producerId },
    data: { lastSkippedAt: new Date() },
  });
  return serializeOnboarding(updated);
}

/** Show wizard on login when incomplete and not dismissed this session. */
export function shouldPromptOnboardingWizard(
  state: ProducerOnboardingState | null,
  sessionLoginAt: Date | null,
): boolean {
  if (!producerNeedsOnboarding(state) || state == null) {
    return false;
  }
  if (!state.lastSkippedAt) return true;
  if (!sessionLoginAt) return true;
  const skippedAt = new Date(state.lastSkippedAt);
  return sessionLoginAt.getTime() > skippedAt.getTime();
}

export function nextIncompleteStep(
  state: ProducerOnboardingState,
): WizardStep {
  if (!state.step1Complete) return 1;
  if (!state.step2Complete) return 2;
  return 3;
}

export function isValidWizardStep(step: number): step is WizardStep {
  return step >= 1 && step <= WIZARD_STEP_COUNT;
}