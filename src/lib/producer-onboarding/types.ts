export const WIZARD_STEP_COUNT = 3;

export type WizardStep = 1 | 2 | 3;

export type ProducerOnboardingState = {
  currentStep: WizardStep;
  step1Complete: boolean;
  step2Complete: boolean;
  step3Complete: boolean;
  completedAt: string | null;
  lastSkippedAt: string | null;
  isComplete: boolean;
};