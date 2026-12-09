import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { RemoveSkillWantedButton } from "@/components/skill-wanted/remove-skill-wanted-button";
import { SkillWantedForm } from "@/components/skill-wanted/skill-wanted-form";
import { prisma } from "@/lib/db";
import { requireProducerPage } from "@/lib/producer/page-guard";

type PageProps = { params: Promise<{ id: string }> };

export default async function EditSkillWantedPage({ params }: PageProps) {
  const { userId } = await requireProducerPage();
  const { id } = await params;

  const row = await prisma.skillWanted.findUnique({ where: { id } });
  if (!row || row.producerId !== userId) {
    notFound();
  }
  if (row.status === "removed") {
    redirect("/producer/settings/skills-wanted");
  }

  return (
    <main className="flex flex-1 flex-col">
      <div className="flex items-center gap-2 p-4 pb-0">
        <Link
          href="/producer/settings/skills-wanted"
          className="flex min-h-11 min-w-11 items-center justify-center text-primary"
          aria-label="Back to skills wanted"
        >
          ←
        </Link>
        <h1 className="text-lg font-semibold text-neutral-900">Edit skill</h1>
      </div>
      <SkillWantedForm
        mode="edit"
        skillWantedId={row.id}
        initialSkill={row.skill}
        initialDescription={row.description}
        backHref="/producer/settings/skills-wanted"
      />
      <RemoveSkillWantedButton skillWantedId={row.id} skillLabel={row.skill} />
    </main>
  );
}