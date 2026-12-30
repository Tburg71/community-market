import Link from "next/link";
import { redirect } from "next/navigation";

import { BatchCreateForm } from "@/components/batch/batch-create-form";
import { formatPickupHoursSummary } from "@/lib/pickup-location/hours-display";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { prisma } from "@/lib/db";

type PageProps = {
  searchParams: Promise<{ productId?: string; style?: string; advanced?: string }>;
};

export default async function NewBatchPage({ searchParams }: PageProps) {
  const { userId } = await requireProducerPage();
  const query = await searchParams;

  const [products, locations] = await Promise.all([
    prisma.product.findMany({
      where: { producerId: userId, status: "active" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        grouping: true,
        foodFulfillmentKind: true,
        defaultBatchQuantity: true,
      },
    }),
    prisma.pickupLocation.findMany({
      where: { producerId: userId, status: "active" },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (products.length === 0) {
    redirect("/producer/products/new?from=batch");
  }
  if (locations.length === 0) {
    redirect("/producer/settings/locations/new?from=batch");
  }

  const locationOptions = locations.map((loc) => {
    const hours = parsePickupHoursJson(loc.pickupHours) ?? [];
    return {
      id: loc.id,
      label: loc.label,
      city: loc.city,
      hoursLabel: formatPickupHoursSummary(hours),
      usState: loc.state,
      pickupHours: hours,
    };
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <div className="flex items-center gap-2">
        <Link
          href="/producer/products"
          className="text-sm font-semibold text-primary"
        >
          ← Products
        </Link>
      </div>
      <h1 className="text-lg font-semibold text-neutral-900">New batch</h1>
      <BatchCreateForm
        products={products}
        locations={locationOptions}
        initialProductId={query.productId}
        initialStyle={query.style}
        initialAdvanced={query.advanced === "1"}
      />
    </main>
  );
}