import Link from "next/link";

import { SkillWantedForm } from "@/components/skill-wanted/skill-wanted-form";
import { requireProducerPage } from "@/lib/producer/page-guard";

export default async function NewSkillWantedPage() {
  await requireProducerPage();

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
        <h1 className="text-lg font-semibold text-neutral-900">Add skill</h1>
      </div>
      <SkillWantedForm
        mode="create"
        backHref="/producer/settings/skills-wanted"
      />
    </main>
  );
}