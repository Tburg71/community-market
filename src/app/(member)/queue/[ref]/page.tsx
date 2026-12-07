import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { LeaveQueueButton } from "@/components/member/leave-queue-button";
import { auth } from "@/lib/auth";
import {
  formatQueueTargetDateLabel,
  queueStatusBadgeLabel,
} from "@/lib/activity/member-activity-display";
import { prisma } from "@/lib/db";
import { formatAvailabilityDate } from "@/lib/member/browse-catalog";

type PageProps = { params: Promise<{ ref: string }> };

export default async function QueueDetailPage({ params }: PageProps) {
  const session = await auth();
  const { ref } = await params;
  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/queue/${ref}`)}`);
  }

  const entry = await prisma.queueEntry.findFirst({
    where: { id: ref, memberId: session.user.id },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          producer: { select: { displayName: true } },
        },
      },
    },
  });

  if (!entry) {
    notFound();
  }

  const canLeave =
    entry.status === "waiting" || entry.status === "notified";
  const positionLabel =
    entry.targetDate == null
      ? "No specific date — earliest available"
      : `#${entry.position} in line`;

  return (
    <>
      <AppHeader title="Queue" backHref="/activity" />
      <main className="flex flex-col gap-6 px-4 py-6 pb-28 text-sm text-neutral-800">
        <QueueDetailHeader
          title={entry.product.name}
          subtitle={`from ${entry.product.producer.displayName}`}
          status={queueStatusBadgeLabel(entry.status)}
        />

        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            TARGET DATE
          </h2>
          <p className="mt-1 text-base text-neutral-900">
            {formatQueueTargetDateLabel(entry.targetDate)}
          </p>
        </section>

        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            POSITION
          </h2>
          <p className="mt-1 text-base text-neutral-900">{positionLabel}</p>
        </section>

        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            QUEUED
          </h2>
          <p className="mt-1 text-base text-neutral-900">
            {formatAvailabilityDate(entry.joinedAt)}
          </p>
        </section>

        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            WHAT HAPPENS NEXT
          </h2>
          <p className="mt-1 text-neutral-700">
            When a batch matching your date opens, you&apos;ll be promoted to an
            order and notified by text.
          </p>
        </section>

        <Link
          href={`/p/${entry.product.id}`}
          className="font-semibold text-primary"
        >
          View product
        </Link>

        {canLeave ? (
          <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3">
            <LeaveQueueButton queueEntryId={entry.id} />
          </div>
        ) : null}
      </main>
    </>
  );
}

function QueueDetailHeader({
  title,
  subtitle,
  status,
}: {
  title: string;
  subtitle: string;
  status: string;
}) {
  return (
    <div>
      <h1 className="text-xl font-semibold text-neutral-900">{title}</h1>
      <p className="mt-1 text-neutral-600">{subtitle}</p>
      <span className="mt-3 inline-flex rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-800">
        {status}
      </span>
    </div>
  );
}