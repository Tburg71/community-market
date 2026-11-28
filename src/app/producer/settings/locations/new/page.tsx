import { PickupLocationForm } from "@/components/pickup-location/pickup-location-form";
import { requireProducerPage } from "@/lib/producer/page-guard";

export default async function NewPickupLocationPage() {
  await requireProducerPage();
  return <PickupLocationForm mode="create" />;
}