import Link from "next/link";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { SkillWantedServiceError } from "@/lib/skill-wanted/errors";
import { getSkillWantedDetailForMember } from "@/lib/skill-wanted/service";

type PageProps = { params: Promise<{ id: string }> };

export default async function SkillEntryDetailPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=%2Fskills");
  }

  const { id } = await params;

  let detail;
  try {
    detail = await getSkillWantedDetailForMember(id, session.user.id);
  } catch (error) {
    if (error instanceof SkillWantedServiceError && error.status === 404) {
      redirect("/skills");
    }
    throw error;
  }

  const { entry, relatedSkills } = detail;

  return (
    <>
      <AppHeader title={entry.skill} backHref="/skills" />
      <main className="flex flex-col gap-6 p-4 pb-24">
        <div>
          <p className="text-xs font-bold tracking-wide text-neutral-500">
            {entry.producerDisplayName.toUpperCase()}
          </p>
          {entry.producerTagline ? (
            <p className="mt-1 text-sm text-neutral-700">{entry.producerTagline}</p>
          ) : null}
          {entry.producerSlug ? (
            <Link
              href={`/producers/${entry.producerSlug}`}
              className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
            >
              View producer profile
            </Link>
          ) : null}
        </div>

        <section>
          <h1 className="text-xl font-semibold text-neutral-900">{entry.skill}</h1>
          {entry.description ? (
            <p className="mt-2 text-sm text-neutral-700 whitespace-pre-wrap">
              {entry.description}
            </p>
          ) : (
            <p className="mt-2 text-sm text-neutral-500">No description provided.</p>
          )}
        </section>

        {relatedSkills.length > 0 ? (
          <section>
            <h2 className="text-xs font-bold tracking-wide text-neutral-500">
              OTHER SKILLS FROM {entry.producerDisplayName.split(" ")[0]?.toUpperCase()}
            </h2>
            <ul className="mt-2 flex flex-col gap-2">
              {relatedSkills.map((row) => (
                <li
                  key={row.id}
                  className="rounded-md border border-neutral-200 bg-white p-3 shadow-card"
                >
                  <p className="text-sm font-semibold text-neutral-900">{row.skill}</p>
                  <Link
                    href={`/skills/offer?ids=${encodeURIComponent(`${entry.id},${row.id}`)}`}
                    className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
                  >
                    Add to offer
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3 shadow-[var(--shadow-sticky)]">
          <Link
            href={`/skills/offer?ids=${encodeURIComponent(entry.id)}`}
            className="flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
          >
            Offer to trade
          </Link>
        </div>
      </main>
    </>
  );
}