import Link from "next/link";

import { producerBottomNavScrollPaddingClassName } from "@/lib/layout/producer-bottom-nav-layout";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { getProducerDeliveryConfig } from "@/lib/delivery-config/service";
import { prisma } from "@/lib/db";

export default async function ProducerSettingsHubPage() {
  const { userId } = await requireProducerPage();

  const [locationCount, delivery] = await Promise.all([
    prisma.pickupLocation.count({
      where: { producerId: userId, status: "active" },
    }),
    getProducerDeliveryConfig(userId),
  ]);

  const deliveryHint = delivery.deliveryAvailableDefault
    ? delivery.deliveryRadiusZips?.length
      ? `${delivery.deliveryRadiusZips.length} ZIP${
          delivery.deliveryRadiusZips.length === 1 ? "" : "s"
        }`
      : "Enabled"
    : "Off";

  return (
    <main
      className={`flex flex-1 flex-col gap-4 p-4 ${producerBottomNavScrollPaddingClassName}`}
    >
      <h1 className="text-lg font-semibold text-neutral-900">Settings</h1>
      <ul className="flex flex-col gap-3">
        <li>
          <Link
            href="/producer/settings/locations"
            className="flex min-h-12 items-center justify-between rounded-md border border-neutral-200 bg-white px-4 py-3 shadow-card"
          >
            <span className="font-semibold text-neutral-900">
              Pickup locations
            </span>
            <span className="text-sm text-neutral-600">
              {locationCount} →
            </span>
          </Link>
        </li>
        <li>
          <Link
            href="/producer/settings/delivery"
            className="flex min-h-12 items-center justify-between rounded-md border border-neutral-200 bg-white px-4 py-3 shadow-card"
          >
            <span className="font-semibold text-neutral-900">
              Delivery defaults
            </span>
            <span className="text-sm text-neutral-600">{deliveryHint} →</span>
          </Link>
        </li>
        <li>
          <Link
            href="/producer/settings/profile"
            className="flex min-h-12 items-center justify-between rounded-md border border-neutral-200 bg-white px-4 py-3 shadow-card"
          >
            <span className="font-semibold text-neutral-900">Public profile</span>
            <span className="text-sm text-neutral-600">Branding →</span>
          </Link>
        </li>
        <li>
          <Link
            href="/producer/settings/plan"
            className="flex min-h-12 items-center justify-between rounded-md border border-neutral-200 bg-white px-4 py-3 shadow-card"
          >
            <span className="font-semibold text-neutral-900">My plan</span>
            <span className="text-sm text-neutral-600">Status →</span>
          </Link>
        </li>
        <li>
          <Link
            href="/producer/settings/skills-wanted"
            className="flex min-h-12 items-center justify-between rounded-md border border-neutral-200 bg-white px-4 py-3 shadow-card"
          >
            <span className="font-semibold text-neutral-900">Skills wanted</span>
            <span className="text-sm text-neutral-600">Trade needs →</span>
          </Link>
        </li>
      </ul>
    </main>
  );
}