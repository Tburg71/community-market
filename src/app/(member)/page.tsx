import Link from "next/link";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function HomePage() {
  const session = await auth();

  return (
    <>
      <AppHeader title="Community Market" showBack={false} />
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 pb-20">
        <section className="rounded-md bg-primary-tint p-4 shadow-[var(--shadow-card)]">
          <h2 className="text-lg font-semibold text-neutral-900">
            Local food &amp; livestock
          </h2>
          <p className="mt-2 text-sm text-neutral-700">
            Discover batch-made goods from producers in your community.
            Payments happen offline — this app coordinates pickup and delivery.
          </p>
        </section>
        {session?.user ? (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-neutral-700">
              Signed in as{" "}
              <strong>{session.user.name ?? session.user.email}</strong>.
            </p>
            <SignOutButton />
          </section>
        ) : (
          <section className="flex gap-3">
            <Link
              href="/signin"
              className="flex h-11 flex-1 items-center justify-center rounded-md border border-neutral-200 bg-white font-semibold text-neutral-900"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="flex h-11 flex-1 items-center justify-center rounded-md bg-primary font-semibold text-white"
            >
              Sign up
            </Link>
          </section>
        )}
        <footer className="mt-auto border-t border-neutral-200 pt-4">
          <Link
            href="/transparency"
            className="text-sm font-semibold text-primary"
          >
            Community transparency
          </Link>
          <p className="mt-1 text-xs text-neutral-600">
            See how producer applications are reviewed (last 90 days).
          </p>
        </footer>
      </main>
    </>
  );
}