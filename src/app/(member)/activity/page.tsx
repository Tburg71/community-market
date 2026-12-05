import { redirect } from "next/navigation";

import { ActivityView } from "@/components/member/activity-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function ActivityPage() {
  const session = await auth();
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent("/activity")}`);
  }

  return (
    <>
      <AppHeader title="My activity" showBack={false} />
      <ActivityView />
    </>
  );
}