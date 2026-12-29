import Link from "next/link";

import { producerBottomNavScrollPaddingClassName } from "@/lib/layout/producer-bottom-nav-layout";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { listProducerSkillWanted } from "@/lib/skill-wanted/service";

export default async function ProducerSkillsWantedPage() {
  const { userId } = await requireProducerPage();
  const entries = await listProducerSkillWanted(userId);

  const active = entries.filter((row) => row.status === "active");
  const removed = entries.filter((row) => row.status === "removed");

  return (
    <main
      className={`flex flex-1 flex-col gap-4 p-4 ${producerBottomNavScrollPaddingClassName}`}
    >
      <div className="flex items-center gap-2">
        <Link
          href="/producer/settings"
          className="flex min-h-11 min-w-11 items-center justify-center text-primary"
          aria-label="Back to settings"
        >
          ←
        </Link>
        <h1 className="flex-1 text-lg font-semibold text-neutral-900">
          Skills wanted
        </h1>
        <Link
          href="/producer/settings/skills-wanted/new"
          className="flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
        >
          + New
        </Link>
      </div>

      <p className="text-sm text-neutral-600">
        Let the community know what you need. Neighbors with those skills can
        offer to trade.
      </p>

      <ul className="flex flex-col gap-3">
        {active.map((row) => (
          <li
            key={row.id}
            className="rounded-md border border-neutral-200 bg-white p-4 shadow-card"
          >
            <p className="font-semibold text-neutral-900">{row.skill}</p>
            {row.description ? (
              <p className="mt-1 text-sm text-neutral-700">{row.description}</p>
            ) : null}
            <div className="mt-3 flex justify-end">
              <Link
                href={`/producer/settings/skills-wanted/${row.id}`}
                className="flex min-h-11 items-center rounded-md border border-neutral-200 px-4 text-sm font-semibold text-primary"
              >
                Edit
              </Link>
            </div>
          </li>
        ))}
      </ul>

      {removed.length > 0 ? (
        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            REMOVED
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {removed.map((row) => (
              <li
                key={row.id}
                className="rounded-md border border-neutral-100 bg-neutral-50 px-4 py-3 text-sm text-neutral-500"
              >
                {row.skill} (removed)
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {entries.length === 0 ? (
        <p className="text-sm text-neutral-500">No skills listed yet.</p>
      ) : null}
    </main>
  );
}