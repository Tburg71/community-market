import { redirect } from "next/navigation";

import { FeedbackSubmitForm } from "@/components/member/feedback-submit-form";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function NewFeedbackPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/feedback/new");
  }

  return (
    <>
      <AppHeader title="Suggest an improvement" backHref="/feedback" />
      <main>
        <FeedbackSubmitForm />
      </main>
    </>
  );
}