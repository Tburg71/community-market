"use client";

import type { ReactNode } from "react";

type Props = {
  step: 1 | 2 | 3;
  title: string;
  children: ReactNode;
  footer: ReactNode;
};

export function WizardShell({ step, title, children, footer }: Props) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-neutral-200 bg-white px-4 py-4">
        <p className="text-sm font-semibold text-neutral-500">Set up your store</p>
        <p className="mt-1 text-sm text-neutral-700" aria-label={`Step ${step} of 3`}>
          Step {step} of 3
        </p>
        <h1
          className="mt-3 text-xl font-semibold text-neutral-900"
          aria-live="polite"
        >
          {title}
        </h1>
      </header>
      <div className="flex flex-1 flex-col gap-6 px-4 py-6">{children}</div>
      <footer className="border-t border-neutral-200 bg-neutral-50 p-4 shadow-sticky">
        {footer}
      </footer>
    </div>
  );
}