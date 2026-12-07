import { notFound, redirect } from "next/navigation";

import { BidDetailView } from "@/components/member/bid-detail-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { loadMemberBidDetail } from "@/lib/bid/service";

type PageProps = { params: Promise<{ ref: string }> };

export default async function BidDetailPage({ params }: PageProps) {
  const session = await auth();
  const { ref } = await params;
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/bid/${ref}`)}`);
  }

  const bid = await loadMemberBidDetail(session.user.id, ref);
  if (!bid) {
    notFound();
  }

  return (
    <>
      <AppHeader title="Bid" backHref="/activity" />
      <BidDetailView initial={bid} />
    </>
  );
}