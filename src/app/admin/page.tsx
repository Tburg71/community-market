import Link from "next/link";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { auth } from "@/lib/auth";

export default async function AdminHomePage() {
  const session = await auth();

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900">Admin — Triage</h1>
      <p className="mt-2 text-sm text-neutral-700">
        Signed in as {session?.user?.name ?? session?.user?.email ?? "admin"}.
        Full triage ships in a later task.
      </p>
      <div className="mt-6 flex max-w-sm flex-col gap-3">
        <SignOutButton variant="admin" />
        <Link href="/" className="font-semibold text-primary">
          Back to member home
        </Link>
      </div>
    </main>
  );
}