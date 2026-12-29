import { redirect } from "next/navigation";

import { FeedbackBoardView } from "@/components/member/feedback-board-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function FeedbackPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/feedback");
  }

  return (
    <>
      <AppHeader title="Feedback" showBack={false} />
      <main>
        <FeedbackBoardView />
      </main>
    </>
  );
}