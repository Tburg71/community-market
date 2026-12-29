import Link from "next/link";

import { producerBottomNavScrollPaddingClassName } from "@/lib/layout/producer-bottom-nav-layout";
import { serializePickupLocation } from "@/lib/pickup-location/serialize";
import { countActiveProductsForLocations } from "@/lib/pickup-location/service";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { prisma } from "@/lib/db";

export default async function PickupLocationsPage() {
  const { userId } = await requireProducerPage();

  const locations = await prisma.pickupLocation.findMany({
    where: { producerId: userId, status: "active" },
    orderBy: { createdAt: "desc" },
  });

  const counts = await countActiveProductsForLocations(
    locations.map((l) => l.id),
  );

  return (
    <main
      className={`flex flex-1 flex-col gap-4 p-4 ${producerBottomNavScrollPaddingClassName}`}
    >
      <div className="flex items-center gap-2">
        <Link
          href="/producer/settings"
          className="min-h-11 min-w-11 flex items-center justify-center text-primary"
          aria-label="Back to settings"
        >
          ←
        </Link>
        <h1 className="flex-1 text-lg font-semibold text-neutral-900">
          Pickup locations
        </h1>
        <Link
          href="/producer/settings/locations/new"
          className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white flex items-center"
        >
          + New
        </Link>
      </div>

      {locations.length === 0 ? (
        <p className="text-sm text-neutral-500">
          Add a pickup location so members know where to collect orders.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {locations.map((row) => {
            const dto = serializePickupLocation(
              row,
              counts.get(row.id) ?? 0,
            );
            const address = `${dto.streetAddress}, ${dto.city}, ${dto.state} ${dto.postalCode}`;
            return (
              <li
                key={row.id}
                className="rounded-md border border-neutral-200 bg-white p-4 shadow-card"
              >
                <p className="font-semibold text-neutral-900">
                  {dto.label ?? "Pickup location"}
                </p>
                <p className="mt-1 text-sm text-neutral-700">{address}</p>
                <p className="mt-1 text-sm text-neutral-500">
                  {dto.pickupHoursSummary}
                </p>
                <p className="mt-1 text-sm text-neutral-500">
                  Used by {dto.activeProductCount} active product
                  {dto.activeProductCount === 1 ? "" : "s"}
                </p>
                <div className="mt-3 flex justify-end">
                  <Link
                    href={`/producer/settings/locations/${row.id}`}
                    className="min-h-11 rounded-md border border-neutral-200 px-4 text-sm font-semibold text-primary flex items-center"
                  >
                    Edit
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}