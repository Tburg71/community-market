import { requireProducerPage } from "@/lib/producer/page-guard";
import {
  getProducerOnboardingState,
  producerNeedsOnboarding,
} from "@/lib/producer-onboarding/service";
import { redirect } from "next/navigation";

export default async function ProducerStartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId } = await requireProducerPage();
  const state = await getProducerOnboardingState(userId);
  if (!producerNeedsOnboarding(state)) {
    redirect("/producer");
  }
  return children;
}