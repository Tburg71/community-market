import Link from "next/link";

import { producerBottomNavScrollPaddingClassName } from "@/lib/layout/producer-bottom-nav-layout";

import type { ProducerMyPlanView } from "@/lib/producer/my-plan";

function formatDate(value: Date | null): string {
  if (!value) return "—";
  return value.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ProducerMyPlanView({ plan }: { plan: ProducerMyPlanView }) {
  const elevated = plan.elevated;

  return (
    <main
      className={`flex flex-1 flex-col gap-4 p-4 ${producerBottomNavScrollPaddingClassName}`}
    >
      <Link
        href="/producer/settings"
        className="text-sm font-semibold text-primary"
      >
        ← Settings
      </Link>
      <h1 className="text-lg font-semibold text-neutral-900">My plan</h1>

      {plan.paidExpired && !elevated ? (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          Your paid plan expired on {formatDate(plan.paidThrough)}. Existing
          media is preserved; new media and listings follow free limits until
          you renew.
        </p>
      ) : null}

      {!plan.paidExpired && plan.expiringSoon && plan.effectiveTier === "paid" ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-neutral-900">
          Your paid plan expires on {formatDate(plan.paidThrough)}. Contact the
          platform team to renew.
        </p>
      ) : null}

      <div className="rounded-md border border-neutral-200 bg-white p-4 shadow-card">
        <div className="flex flex-wrap gap-2">
          <span
            className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
              elevated ?
                "bg-success/15 text-success"
              : "bg-neutral-100 text-neutral-700"
            }`}
          >
            {elevated ? "Elevated benefits" : "Free"}
          </span>
          {!elevated && plan.effectiveTier === "free" ? (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-700">
              Free plan
            </span>
          ) : null}
        </div>
        {plan.paidThrough ? (
          <p className="mt-2 text-sm text-neutral-800">
            Paid through {formatDate(plan.paidThrough)}
          </p>
        ) : null}
        {plan.sponsorThrough ? (
          <p className="mt-1 text-sm text-neutral-800">
            Sponsor through {formatDate(plan.sponsorThrough)}
          </p>
        ) : null}
      </div>

      <section className="rounded-md border border-neutral-200 bg-white p-4 shadow-card">
        <h2 className="text-sm font-semibold text-neutral-900">Usage</h2>
        <p className="mt-2 text-sm text-neutral-800">
          Active product listings: {plan.activeCount} / {plan.activeLimit}
        </p>
        <p className="text-sm text-neutral-800">
          Batches: up to {plan.batchLimit} non-terminal per product
        </p>
        {plan.atActiveCap ? (
          <p className="mt-2 text-sm text-neutral-600">
            Pause a listing or contact us to upgrade. You can still save drafts
            or create paused listings to prepare new products.
          </p>
        ) : null}
      </section>

      <div className="grid gap-3">
        <PlanCard
          title="Free plan"
          caps={plan.caps.free}
          current={!elevated}
        />
        <PlanCard
          title="Paid / sponsor benefits"
          subtitle="~$10/mo (billed offline)"
          caps={plan.caps.elevated}
          current={elevated}
        />
      </div>

      <p className="text-sm text-neutral-600">
        Billed offline by the platform team. Contact us to upgrade or sponsor.
      </p>
    </main>
  );
}

function PlanCard({
  title,
  subtitle,
  caps,
  current,
}: {
  title: string;
  subtitle?: string;
  caps: {
    maxImages: number;
    maxVideos: number;
    maxVideoSeconds: number;
    maxActiveProducts: number;
    maxBatchesPerProduct: number;
  };
  current: boolean;
}) {
  return (
    <div
      className={`rounded-md border p-4 shadow-card ${
        current ? "border-primary bg-primary/5" : "border-neutral-200 bg-white"
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold text-neutral-900">{title}</h2>
        {subtitle ? (
          <span className="text-sm text-neutral-600">{subtitle}</span>
        ) : null}
      </div>
      <ul className="mt-2 list-inside list-disc text-sm text-neutral-800">
        <li>
          {caps.maxImages} photos per product, {caps.maxVideos} video
          {caps.maxVideos === 1 ? "" : "s"} per product, {caps.maxVideoSeconds}s
          max per video
        </li>
        <li>{caps.maxActiveProducts} active product listings</li>
        <li>{caps.maxBatchesPerProduct} open batches per product</li>
      </ul>
      {current ? (
        <p className="mt-3 text-sm font-semibold text-primary">Current plan</p>
      ) : null}
    </div>
  );
}