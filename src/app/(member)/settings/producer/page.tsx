import { redirect } from "next/navigation";

import { BecomeProducerForm } from "@/components/member/become-producer-form";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { getMemberProducerApplicationStatus } from "@/lib/producer-application/service";

export default async function BecomeProducerSettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/producer");
  }

  const status = await getMemberProducerApplicationStatus(
    session.user.id,
    session.user.roles,
  );

  return (
    <>
      <AppHeader title="Become a producer" backHref="/settings" />
      <main>
        <BecomeProducerForm
          initialStatus={{
            status: status.status,
            note: status.note,
            canSubmit: status.canSubmit,
            blockReason: status.blockReason,
          }}
        />
      </main>
    </>
  );
}