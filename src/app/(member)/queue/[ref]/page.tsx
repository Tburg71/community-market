import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  formatQueueTargetDateLabel,
  queueStatusBadgeLabel,
} from "@/lib/activity/member-activity-display";
import { pickupWindowStart } from "@/lib/member/browse-catalog";

type PageProps = { params: Promise<{ ref: string }> };

export default async function QueueDetailStubPage({ params }: PageProps) {
  const session = await auth();
  const { ref } = await params;
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/queue/${ref}`)}`);
  }

  const entry = await prisma.queueEntry.findFirst({
    where: { id: ref, memberId: session.user.id },
    include: {
      product: { select: { id: true, name: true } },
      batch: { select: { effectivePickupWindow: true } },
    },
  });

  if (!entry) {
    notFound();
  }

  const pickupStart = entry.batch
    ? pickupWindowStart(entry.batch.effectivePickupWindow)
    : null;

  return (
    <>
      <AppHeader title="Queue" backHref="/activity" />
      <main className="space-y-4 px-4 py-6 pb-20 text-sm text-neutral-700">
        <p>
          <span className="font-semibold text-neutral-900">{entry.product.name}</span>
          {" — "}
          position {entry.position}, {queueStatusBadgeLabel(entry.status)}.
        </p>
        <p>{formatQueueTargetDateLabel(entry.targetDate, pickupStart)}.</p>
        <p>
          Leave queue and full queue detail ship in a later task.{" "}
          <Link
            href={`/p/${entry.product.id}`}
            className="font-semibold text-primary"
          >
            View product
          </Link>
        </p>
      </main>
    </>
  );
}