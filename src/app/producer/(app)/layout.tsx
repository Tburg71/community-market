import { requireProducerPage } from "@/lib/producer/page-guard";
import { enforceProducerOnboardingRedirect } from "@/lib/producer/require-onboarding";

export default async function ProducerAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireProducerPage();
  await enforceProducerOnboardingRedirect("/producer");
  return children;
}