import Link from "next/link";
import { redirect } from "next/navigation";

import { BrowseView } from "@/components/member/browse-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function BrowsePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/browse");
  }

  return (
    <>
      <AppHeader title="Browse" backHref="/" />
      <main>
        <div className="border-b border-neutral-200 bg-neutral-50 px-4 py-2">
          <Link href="/sponsors" className="text-sm font-semibold text-primary">
            Sponsor producers
          </Link>
        </div>
        <BrowseView />
      </main>
    </>
  );
}