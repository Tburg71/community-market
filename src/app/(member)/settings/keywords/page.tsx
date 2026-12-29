import { redirect } from "next/navigation";

import { KeywordAlertsView } from "@/components/member/keyword-alerts-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function KeywordAlertsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/keywords");
  }

  return (
    <>
      <AppHeader title="Keyword alerts" backHref="/settings" />
      <main>
        <KeywordAlertsView />
      </main>
    </>
  );
}