import { notFound, redirect } from "next/navigation";

import { OrderDetailView } from "@/components/member/order-detail-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { loadMemberOrderDetail } from "@/lib/order/order-detail-service";

type PageProps = { params: Promise<{ ref: string }> };

export default async function OrderDetailPage({ params }: PageProps) {
  const session = await auth();
  const { ref } = await params;
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/order/${ref}`)}`);
  }

  const order = await loadMemberOrderDetail(session.user.id, ref);
  if (!order) {
    notFound();
  }

  return (
    <>
      <AppHeader
        title={`Order #${order.displayRef}`}
        backHref="/activity"
      />
      <OrderDetailView initial={order} />
    </>
  );
}