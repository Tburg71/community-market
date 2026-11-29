import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import {
  getProducerOnboardingState,
  producerNeedsOnboarding,
  shouldPromptOnboardingWizard,
} from "@/lib/producer-onboarding/service";
import { hasProducerAccess } from "@/lib/roles";

export async function enforceProducerOnboardingRedirect(pathname: string) {
  const session = await auth();
  if (!session?.user?.id || !hasProducerAccess(session.user.roles)) {
    return;
  }

  const isWizardRoute = pathname === "/producer/start";
  if (!pathname.startsWith("/producer")) {
    return;
  }

  const state = await getProducerOnboardingState(session.user.id);
  const sessionLoginAt = session.loginAt
    ? new Date(session.loginAt)
    : null;
  const prompt = shouldPromptOnboardingWizard(state, sessionLoginAt);

  if (prompt && !isWizardRoute) {
    redirect("/producer/start");
  }
  if (!producerNeedsOnboarding(state) && isWizardRoute) {
    redirect("/producer");
  }
}