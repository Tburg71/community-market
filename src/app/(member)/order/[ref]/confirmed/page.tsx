import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck } from "lucide-react";

import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { loadOrderConfirmation } from "@/lib/order/order-confirmation";
import {
  formatOrderItemQuantityLine,
  formatOrderItemTotalLine,
} from "@/lib/order/order-member-display";

type PageProps = { params: Promise<{ ref: string }> };

export default async function OrderConfirmedPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user) {
    const { ref } = await params;
    redirect(
      `/signin?callbackUrl=${encodeURIComponent(`/order/${ref}/confirmed`)}`,
    );
  }

  const { ref } = await params;
  const confirmation = await loadOrderConfirmation(session.user.id, ref);
  if (!confirmation) {
    redirect("/browse");
  }

  const fulfillmentLine = confirmation.isDelivery
    ? `Delivery: ZIP on file · ${confirmation.pickupLabel}`
    : `Pickup: ${confirmation.pickupLabel}`;

  return (
    <>
      <AppHeader title="Order placed" showBack={false} />
      <main className="flex flex-col gap-6 px-4 py-8 pb-24">
        <div className="flex flex-col items-center gap-3 text-center">
          <CircleCheck
            className="h-14 w-14 text-primary"
            aria-hidden
            strokeWidth={1.5}
          />
          <h1 className="text-2xl font-bold text-neutral-900">Order placed</h1>
          <p className="text-sm text-neutral-700">
            We&apos;ve notified {confirmation.producerDisplayName}. They&apos;ll
            accept your order soon.
          </p>
        </div>

        <div className="rounded-md border border-neutral-200 bg-white p-4 text-sm">
          <p className="font-semibold text-neutral-900">
            {confirmation.productName}
          </p>
          <p className="text-neutral-700">
            {formatOrderItemQuantityLine(
              confirmation.quantity,
              confirmation.sizeLine,
            )}
          </p>
          <p className="font-medium text-neutral-900">
            {formatOrderItemTotalLine(confirmation.lineTotalCents)}
          </p>
          <p className="mt-2 text-neutral-700">{fulfillmentLine}</p>
          {!confirmation.isDelivery ? (
            <p className="text-neutral-600">
              {confirmation.pickupTime} · {confirmation.locationLabel}
            </p>
          ) : (
            <p className="text-neutral-600">
              They&apos;ll contact you to arrange delivery.
            </p>
          )}
        </div>

        <section>
          <h2 className="text-sm font-bold text-neutral-900">What happens next</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-neutral-700">
            <li>{confirmation.producerDisplayName} confirms your order</li>
            <li>We text you when it&apos;s ready</li>
            <li>
              {confirmation.isDelivery
                ? "You receive your order and pay"
                : "You pick up and pay"}
            </li>
          </ol>
        </section>

        <Link
          href={`/order/${confirmation.ref}`}
          className="flex h-11 items-center justify-center rounded-md border border-neutral-300 text-sm font-semibold text-neutral-900"
        >
          View order
        </Link>

        <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3 shadow-[var(--shadow-sticky)]">
          <Link
            href="/"
            className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white"
          >
            Back to home
          </Link>
        </div>
      </main>
    </>
  );
}