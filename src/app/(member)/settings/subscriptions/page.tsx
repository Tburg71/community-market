import { redirect } from "next/navigation";

import { ProductSubscriptionsView } from "@/components/member/product-subscriptions-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";

export default async function ProductSubscriptionsSettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/settings/subscriptions");
  }

  return (
    <>
      <AppHeader title="Notify me" backHref="/settings" />
      <main>
        <ProductSubscriptionsView />
      </main>
    </>
  );
}