import { redirect } from "next/navigation";

import { MemberProfileForm } from "@/components/member/member-profile-form";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function MemberProfileSettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/profile");
  }

  return (
    <>
      <AppHeader title="Profile" backHref="/settings" />
      <main>
        <MemberProfileForm />
      </main>
    </>
  );
}