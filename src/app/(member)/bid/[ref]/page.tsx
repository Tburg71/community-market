import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

type PageProps = { params: Promise<{ ref: string }> };

export default async function BidDetailStubPage({ params }: PageProps) {
  const session = await auth();
  const { ref } = await params;
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/bid/${ref}`)}`);
  }

  const bid = await prisma.bid.findFirst({
    where: { id: ref, memberId: session.user.id },
    select: {
      amountCents: true,
      status: true,
      auction: {
        select: {
          batch: {
            select: {
              product: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  if (!bid) {
    notFound();
  }

  const product = bid.auction.batch.product;
  const amount = `$${(bid.amountCents / 100).toFixed(2)}`;

  return (
    <>
      <AppHeader title="Bid" backHref="/activity" />
      <main className="space-y-4 px-4 py-6 pb-20 text-sm text-neutral-700">
        <p>
          <span className="font-semibold text-neutral-900">{product.name}</span>
          {" — "}
          your bid {amount} ({bid.status}).
        </p>
        <p>
          Full bid detail (rebid, countdown) ships in a later task.{" "}
          <Link href={`/p/${product.id}`} className="font-semibold text-primary">
            View product
          </Link>
        </p>
      </main>
    </>
  );
}