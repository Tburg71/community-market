import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  title: string;
  children: ReactNode;
};

export function LegalDocumentShell({ title, children }: Props) {
  return (
    <div className="min-h-dvh bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white px-4 py-4">
        <Link href="/" className="text-sm font-semibold text-primary">
          ← Community Market
        </Link>
      </header>
      <main className="mx-auto max-w-lg px-4 py-8">
        <h1 className="text-xl font-semibold text-neutral-900">{title}</h1>
        <div className="prose-neutral mt-4 space-y-4 text-sm leading-relaxed text-neutral-800">
          {children}
        </div>
        <nav className="mt-8 flex flex-wrap gap-4 border-t border-neutral-200 pt-4 text-sm font-semibold">
          <Link href="/terms" className="text-primary">
            Terms of Service
          </Link>
          <Link href="/privacy" className="text-primary">
            Privacy Policy
          </Link>
          <Link href="/transparency" className="text-primary">
            Community transparency
          </Link>
        </nav>
      </main>
    </div>
  );
}