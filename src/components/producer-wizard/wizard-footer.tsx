"use client";

type Props = {
  showBack?: boolean;
  onBack?: () => void;
  onSkip: () => void;
  onContinue: () => void;
  continueLabel?: string;
  continuing?: boolean;
  skipping?: boolean;
};

export function WizardFooter({
  showBack,
  onBack,
  onSkip,
  onContinue,
  continueLabel = "Continue",
  continuing = false,
  skipping = false,
}: Props) {
  return (
    <div className="flex flex-col gap-2">
      {showBack ? (
        <button
          type="button"
          onClick={onBack}
          disabled={continuing || skipping}
          className="min-h-11 w-full rounded-md border border-neutral-200 bg-white text-sm font-semibold text-neutral-900 disabled:opacity-50"
        >
          Back
        </button>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onSkip}
          disabled={continuing || skipping}
          className="min-h-11 rounded-md border border-neutral-200 bg-white text-sm font-semibold text-neutral-700 disabled:opacity-50"
        >
          {skipping ? "Skipping…" : "Skip for now"}
        </button>
        <button
          type="button"
          onClick={onContinue}
          disabled={continuing || skipping}
          className="min-h-11 rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-50"
        >
          {continuing ? "Saving…" : continueLabel}
        </button>
      </div>
    </div>
  );
}