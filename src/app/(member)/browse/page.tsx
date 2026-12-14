import { Settings } from "lucide-react";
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
      <AppHeader
        title="Browse"
        backHref="/"
        action={
          <Link
            href="/settings"
            className="flex h-11 w-11 items-center justify-center rounded-md text-neutral-900"
            aria-label="Settings"
          >
            <Settings size={24} aria-hidden />
          </Link>
        }
      />
      <main>
        <BrowseView />
      </main>
    </>
  );
}