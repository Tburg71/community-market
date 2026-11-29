import { describe, expect, it } from "vitest";

import { producerNeedsOnboarding } from "@/lib/producer-onboarding/service";

describe("producer onboarding redirect logic", () => {
  it("redirects producers with incomplete wizard", () => {
    expect(
      producerNeedsOnboarding({
        currentStep: 1,
        step1Complete: false,
        step2Complete: false,
        step3Complete: false,
        completedAt: null,
        lastSkippedAt: null,
        isComplete: false,
      }),
    ).toBe(true);
  });

  it("does not redirect when wizard is complete", () => {
    expect(
      producerNeedsOnboarding({
        currentStep: 3,
        step1Complete: true,
        step2Complete: true,
        step3Complete: true,
        completedAt: "2026-11-01T00:00:00.000Z",
        lastSkippedAt: null,
        isComplete: true,
      }),
    ).toBe(false);
  });
});