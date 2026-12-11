import { redirect } from "next/navigation";

import { SmsPreferencesForm } from "@/components/member/sms-preferences-form";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function SmsPreferencesPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/sms");
  }

  return (
    <>
      <AppHeader title="SMS preferences" backHref="/settings" />
      <main>
        <SmsPreferencesForm />
      </main>
    </>
  );
}