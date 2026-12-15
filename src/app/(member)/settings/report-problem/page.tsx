import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { ProblemReportSubmitForm } from "@/components/member/problem-report-submit-form";
import { auth } from "@/lib/auth";

export default async function ReportProblemSettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/report-problem");
  }

  return (
    <>
      <AppHeader title="Report a problem" backHref="/settings" />
      <main>
        <ProblemReportSubmitForm initialPageUrl="" />
      </main>
    </>
  );
}