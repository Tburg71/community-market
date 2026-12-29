import Link from "next/link";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { AppHeader } from "@/components/layout/app-header";
import { SupportCommunityHome } from "@/components/member/support-community-home";
import { auth } from "@/lib/auth";
import { loadSupportModalPublicData } from "@/lib/support/support-modal-service";

type PageProps = {
  searchParams: Promise<{ support?: string }>;
};

export default async function HomePage({ searchParams }: PageProps) {
  const session = await auth();
  const params = await searchParams;
  const supportData = await loadSupportModalPublicData();
  const initialSupportOpen =
    params.support === "1" || params.support === "open";

  return (
    <>
      <AppHeader title="Community Market" showBack={false} />
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 pb-20">
        {supportData ? (
          <SupportCommunityHome
            data={supportData}
            initialOpen={initialSupportOpen}
          />
        ) : null}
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
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
            <Link href="/terms" className="text-primary">
              Terms
            </Link>
            <Link href="/privacy" className="text-primary">
              Privacy
            </Link>
            <Link href="/transparency" className="text-primary">
              Transparency
            </Link>
            <Link href="/sponsors" className="text-primary">
              Sponsor producers
            </Link>
          </nav>
          <p className="mt-2 text-xs text-neutral-600">
            Terms and Privacy are placeholders until legal review (T10.5).
          </p>
        </footer>
      </main>
    </>
  );
}