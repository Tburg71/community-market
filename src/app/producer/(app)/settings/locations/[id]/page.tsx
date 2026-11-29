import { notFound } from "next/navigation";

import { PickupLocationForm } from "@/components/pickup-location/pickup-location-form";
import { serializePickupLocation } from "@/lib/pickup-location/serialize";
import { countActiveProductsForLocations } from "@/lib/pickup-location/service";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { prisma } from "@/lib/db";

type PageProps = { params: Promise<{ id: string }> };

export default async function EditPickupLocationPage({ params }: PageProps) {
  const { userId } = await requireProducerPage();
  const { id } = await params;

  const location = await prisma.pickupLocation.findFirst({
    where: { id, producerId: userId, status: "active" },
  });
  if (!location) notFound();

  const counts = await countActiveProductsForLocations([location.id]);
  const dto = serializePickupLocation(location, counts.get(location.id) ?? 0);
  const canDelete = dto.activeProductCount === 0;

  return (
    <PickupLocationForm mode="edit" initial={dto} canDelete={canDelete} />
  );
}