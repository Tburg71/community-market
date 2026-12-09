import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { SkillsTradeOfferForm } from "@/components/member/skills-trade-offer-form";
import { auth } from "@/lib/auth";
import { SkillWantedServiceError } from "@/lib/skill-wanted/errors";
import { loadSkillsTradeOfferContext } from "@/lib/skill-wanted/service";

type PageProps = { searchParams: Promise<{ ids?: string }> };

export default async function SkillsTradeOfferPage({ searchParams }: PageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=%2Fskills");
  }

  const { ids: idsParam } = await searchParams;
  const skillWantedIds =
    idsParam
      ?.split(",")
      .map((id) => id.trim())
      .filter(Boolean) ?? [];

  if (skillWantedIds.length === 0) {
    redirect("/skills");
  }

  let context;
  try {
    context = await loadSkillsTradeOfferContext(session.user.id, skillWantedIds);
  } catch (error) {
    if (error instanceof SkillWantedServiceError) {
      redirect("/skills");
    }
    throw error;
  }

  return (
    <>
      <AppHeader title="Offer trade" backHref="/skills" />
      <main>
        <SkillsTradeOfferForm
          producerDisplayName={context.producerDisplayName}
          skills={context.skills}
          producerProducts={context.producerProducts}
          memberPostalCode={context.memberPostalCode}
          deliveryConfig={context.deliveryConfig}
          relatedSkills={context.relatedSkills}
        />
      </main>
    </>
  );
}