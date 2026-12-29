import { redirect } from "next/navigation";

import { SettingsHubLinks } from "@/components/member/settings-hub-links";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function MemberSettingsHubPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings");
  }

  return (
    <>
      <AppHeader title="Settings" backHref="/" />
      <main>
        <SettingsHubLinks memberId={session.user.id} />
      </main>
    </>
  );
}