import { redirect } from "next/navigation";

import { KeywordAlertDetail } from "@/components/member/keyword-alert-detail";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

type PageProps = { params: Promise<{ id: string }> };

export default async function KeywordAlertDetailPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/keywords");
  }

  const { id } = await params;

  return (
    <>
      <AppHeader title="Keyword alert" backHref="/settings/keywords" />
      <main>
        <KeywordAlertDetail alertId={id} />
      </main>
    </>
  );
}