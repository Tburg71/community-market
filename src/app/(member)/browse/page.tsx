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
          <a
            href="/settings"
            className="flex h-11 w-11 items-center justify-center text-xs font-semibold text-primary"
            aria-label="Delivery ZIP settings"
          >
            ZIP
          </a>
        }
      />
      <main>
        <BrowseView />
      </main>
    </>
  );
}