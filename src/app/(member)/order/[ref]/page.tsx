import Link from "next/link";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

type PageProps = { params: Promise<{ ref: string }> };

/** Order detail (M9) ships in T4.2; keep a safe stub so confirmation link works. */
export default async function OrderDetailPlaceholderPage({ params }: PageProps) {
  const session = await auth();
  const { ref } = await params;
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/order/${ref}`)}`);
  }

  return (
    <>
      <AppHeader title="Order" backHref="/activity" />
      <main className="px-4 py-6">
        <p className="text-sm text-neutral-700">
          Full order detail (QR codes, timeline, cancel) is part of task T4.2.
        </p>
        <Link
          href="/activity"
          className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
        >
          Go to My activity
        </Link>
      </main>
    </>
  );
}