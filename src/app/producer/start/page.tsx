import { ProducerWizard } from "@/components/producer-wizard/producer-wizard";
import { requireProducerPage } from "@/lib/producer/page-guard";
import {
  getOrCreateProducerOnboarding,
  serializeOnboarding,
} from "@/lib/producer-onboarding/service";
import { prisma } from "@/lib/db";

export default async function ProducerStartPage() {
  const { userId } = await requireProducerPage();
  const onboardingRow = await getOrCreateProducerOnboarding(userId);
  const initialOnboarding = serializeOnboarding(onboardingRow);

  const [locations, products] = await Promise.all([
    prisma.pickupLocation.findMany({
      where: { producerId: userId, status: "active" },
      orderBy: { createdAt: "asc" },
      select: { id: true, label: true, streetAddress: true },
    }),
    prisma.product.findMany({
      where: { producerId: userId, status: "active" },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <ProducerWizard
      initialOnboarding={initialOnboarding}
      locations={locations.map((l) => ({
        id: l.id,
        label: l.label ?? l.streetAddress,
      }))}
      products={products}
    />
  );
}