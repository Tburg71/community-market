"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { SkillWantedBrowseGroup } from "@/lib/skill-wanted/service";

type SkillsWantedBrowseProps = {
  groups: SkillWantedBrowseGroup[];
};

export function SkillsWantedBrowse({ groups }: SkillsWantedBrowseProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((group) => ({
        ...group,
        entries: group.entries.filter(
          (entry) =>
            entry.skill.toLowerCase().includes(q) ||
            entry.description?.toLowerCase().includes(q) ||
            group.producerDisplayName.toLowerCase().includes(q),
        ),
      }))
      .filter((group) => group.entries.length > 0);
  }, [groups, query]);

  const selectedProducerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const group of groups) {
      for (const entry of group.entries) {
        if (selected.has(entry.id)) ids.add(group.producerId);
      }
    }
    return ids;
  }, [groups, selected]);

  const selectedProducerId =
    selectedProducerIds.size === 1 ? [...selectedProducerIds][0] : null;

  function toggle(id: string, producerId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        return next;
      }
      if (selectedProducerIds.size === 1 && !selectedProducerIds.has(producerId)) {
        setToast("Select skills from one producer at a time.");
        return prev;
      }
      next.add(id);
      return next;
    });
  }

  const offerHref =
    selected.size > 0 && selectedProducerId
      ? `/skills/offer?ids=${encodeURIComponent([...selected].join(","))}`
      : null;

  const selectedGroup = groups.find((g) => g.producerId === selectedProducerId);
  const selectionLabel =
    selected.size > 0 && selectedGroup
      ? `${selected.size} selected from ${selectedGroup.producerDisplayName}`
      : null;

  if (groups.length === 0) {
    return (
      <p className="px-4 py-8 text-sm text-neutral-600">
        No skills wanted right now. Check back soon.
      </p>
    );
  }

  return (
    <div className="flex flex-col pb-28">
      {toast ? (
        <p
          className="mx-4 mt-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {toast}
        </p>
      ) : null}
      <div className="px-4 py-3">
        <label className="sr-only" htmlFor="skills-search">
          Search skills
        </label>
        <input
          id="skills-search"
          type="search"
          placeholder="Search skills…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-h-11 w-full rounded-md border border-neutral-200 px-3 text-sm"
        />
      </div>

      <div className="flex flex-col gap-5 px-4">
        {filteredGroups.length === 0 ? (
          <p className="text-sm text-neutral-600">No matching skills.</p>
        ) : (
          filteredGroups.map((group) => (
            <fieldset key={group.producerId} className="flex flex-col gap-2">
              <legend className="text-xs font-bold tracking-wide text-neutral-500">
                {group.producerDisplayName.toUpperCase()}
              </legend>
              {group.entries.map((entry) => {
                const checked = selected.has(entry.id);
                return (
                  <label
                    key={entry.id}
                    className="flex cursor-pointer gap-3 rounded-md border border-neutral-200 bg-white p-3 shadow-card"
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-5 shrink-0"
                      checked={checked}
                      onChange={() => toggle(entry.id, group.producerId)}
                      aria-label={`Select ${entry.skill}`}
                    />
                    <span className="flex flex-1 flex-col gap-1">
                      <Link
                        href={`/skills/${entry.id}`}
                        className="text-sm font-semibold text-neutral-900"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {entry.skill}
                      </Link>
                      {entry.description ? (
                        <span className="text-sm text-neutral-700">
                          {entry.description}
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ))
        )}
      </div>

      {selectionLabel && offerHref ? (
        <div
          className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3 shadow-[var(--shadow-sticky)]"
          aria-live="polite"
        >
          <p className="mb-2 text-center text-xs text-neutral-600">
            {selectionLabel}
          </p>
          <Link
            href={offerHref}
            className="flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
          >
            {selected.size === 1
              ? "Offer to trade"
              : "Offer trade with selected skills"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}