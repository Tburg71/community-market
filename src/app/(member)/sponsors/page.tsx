import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { SponsorDirectoryView } from "@/components/member/sponsor-directory-view";
import { auth } from "@/lib/auth";
import { loadSponsorDirectory } from "@/lib/member/sponsor-directory";

export default async function SponsorsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=%2Fsponsors");
  }

  const entries = await loadSponsorDirectory();

  return (
    <>
      <AppHeader title="Sponsor producers" backHref="/browse" />
      <main className="px-4 py-4 pb-24">
        <SponsorDirectoryView entries={entries} />
      </main>
    </>
  );
}