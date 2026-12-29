import { redirect } from "next/navigation";

import { PaymentQrSettingsView } from "@/components/member/payment-qr-settings-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function PaymentQrSettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/qr");
  }

  return (
    <>
      <AppHeader title="Payment QR codes" backHref="/settings" />
      <main>
        <PaymentQrSettingsView />
      </main>
    </>
  );
}