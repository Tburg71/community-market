import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { CheckoutForm } from "@/components/member/checkout-form";
import { auth } from "@/lib/auth";

type PageProps = {
  searchParams: Promise<{ productId?: string; batchId?: string; saleChannel?: string }>;
};

export default async function CheckoutPage({ searchParams }: PageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=%2Fcheckout");
  }

  const { productId, batchId, saleChannel } = await searchParams;
  if (!productId || !batchId) {
    redirect("/browse");
  }

  const saleChannelMode =
    saleChannel === "trade" ? ("trade" as const) : ("buy_now" as const);

  return (
    <>
      <AppHeader title="Checkout" backHref={`/p/${productId}`} />
      <main>
        <CheckoutForm
          productId={productId}
          batchId={batchId}
          saleChannel={saleChannelMode}
        />
      </main>
    </>
  );
}