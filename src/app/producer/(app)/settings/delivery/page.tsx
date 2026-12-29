import { DeliveryDefaultsForm } from "@/components/delivery-config/delivery-defaults-form";
import { producerBottomNavScrollPaddingClassName } from "@/lib/layout/producer-bottom-nav-layout";
import { getProducerDeliveryConfig } from "@/lib/delivery-config/service";
import { requireProducerPage } from "@/lib/producer/page-guard";

export default async function ProducerDeliveryDefaultsPage() {
  const { userId } = await requireProducerPage();
  const initial = await getProducerDeliveryConfig(userId);

  return (
    <main
      className={`flex flex-1 flex-col p-4 ${producerBottomNavScrollPaddingClassName}`}
    >
      <DeliveryDefaultsForm initial={initial} />
    </main>
  );
}