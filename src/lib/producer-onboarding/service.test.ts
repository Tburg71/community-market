import { describe, expect, it } from "vitest";

import {
  nextIncompleteStep,
  producerNeedsOnboarding,
  serializeOnboarding,
  shouldPromptOnboardingWizard,
} from "./service";
import type { ProducerOnboardingState } from "./types";

function mockRow(
  overrides: Partial<{
    currentStep: number;
    step1Complete: boolean;
    step2Complete: boolean;
    step3Complete: boolean;
    completedAt: Date | null;
  }> = {},
) {
  return {
    producerId: "p1",
    currentStep: overrides.currentStep ?? 1,
    step1Complete: overrides.step1Complete ?? false,
    step2Complete: overrides.step2Complete ?? false,
    step3Complete: overrides.step3Complete ?? false,
    completedAt: overrides.completedAt ?? null,
    lastSkippedAt: null,
    updatedAt: new Date(),
  };
}

describe("producer onboarding state", () => {
  it("treats missing state as needing onboarding", () => {
    expect(producerNeedsOnboarding(null)).toBe(true);
  });

  it("marks complete when all steps done", () => {
    const state = serializeOnboarding(
      mockRow({
        step1Complete: true,
        step2Complete: true,
        step3Complete: true,
        currentStep: 3,
      }),
    );
    expect(state.isComplete).toBe(true);
    expect(producerNeedsOnboarding(state)).toBe(false);
  });

  it("resumes at first incomplete step", () => {
    const state: ProducerOnboardingState = {
      currentStep: 3,
      step1Complete: true,
      step2Complete: false,
      step3Complete: false,
      completedAt: null,
      lastSkippedAt: null,
      isComplete: false,
    };
    expect(nextIncompleteStep(state)).toBe(2);
  });

  it("does not prompt after skip in the same session", () => {
    const state: ProducerOnboardingState = {
      currentStep: 1,
      step1Complete: false,
      step2Complete: false,
      step3Complete: false,
      completedAt: null,
      lastSkippedAt: "2026-11-28T12:00:00.000Z",
      isComplete: false,
    };
    const loginAt = new Date("2026-11-28T11:00:00.000Z");
    expect(shouldPromptOnboardingWizard(state, loginAt)).toBe(false);
  });

  it("prompts again on a newer login after skip", () => {
    const state: ProducerOnboardingState = {
      currentStep: 2,
      step1Complete: true,
      step2Complete: false,
      step3Complete: false,
      completedAt: null,
      lastSkippedAt: "2026-11-28T11:00:00.000Z",
      isComplete: false,
    };
    const loginAt = new Date("2026-11-29T08:00:00.000Z");
    expect(shouldPromptOnboardingWizard(state, loginAt)).toBe(true);
  });

  it("completes when completedAt is set", () => {
    const state = serializeOnboarding(
      mockRow({
        completedAt: new Date("2026-01-01T00:00:00.000Z"),
      }),
    );
    expect(state.isComplete).toBe(true);
  });
});