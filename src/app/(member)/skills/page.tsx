import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { SkillsWantedBrowse } from "@/components/member/skills-wanted-browse";
import { auth } from "@/lib/auth";
import { listActiveSkillsForBrowse } from "@/lib/skill-wanted/service";

type PageProps = {
  searchParams: Promise<{ producerId?: string }>;
};

export default async function SkillsWantedBrowsePage({ searchParams }: PageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=%2Fskills");
  }

  const { producerId } = await searchParams;
  const groups = await listActiveSkillsForBrowse({
    producerId: producerId?.trim() || null,
  });

  return (
    <>
      <AppHeader title="Skills wanted" />
      <main>
        <SkillsWantedBrowse groups={groups} />
      </main>
    </>
  );
}