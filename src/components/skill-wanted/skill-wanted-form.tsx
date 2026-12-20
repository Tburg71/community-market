"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { producerBottomNavScrollPaddingClassName } from "@/lib/layout/producer-bottom-nav-layout";

type SkillWantedFormProps = {
  mode: "create" | "edit";
  skillWantedId?: string;
  initialSkill?: string;
  initialDescription?: string | null;
  backHref: string;
};

export function SkillWantedForm({
  mode,
  skillWantedId,
  initialSkill = "",
  initialDescription = "",
  backHref,
}: SkillWantedFormProps) {
  const router = useRouter();
  const [skill, setSkill] = useState(initialSkill);
  const [description, setDescription] = useState(initialDescription ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const url =
        mode === "create"
          ? "/api/skills-wanted"
          : `/api/skills-wanted/${skillWantedId}`;
      const response = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skill,
          description: description.trim() || null,
        }),
      });
      const data: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not save skill.");
        return;
      }
      router.push(backHref);
      router.refresh();
    } catch {
      setError("Could not save skill.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex flex-col gap-4 p-4 ${producerBottomNavScrollPaddingClassName}`}
    >
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-neutral-900">Skill</span>
        <input
          required
          maxLength={120}
          value={skill}
          onChange={(event) => setSkill(event.target.value)}
          className="min-h-11 rounded-md border border-neutral-200 px-3"
          placeholder="e.g. Farm labor"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-neutral-900">
          Description (optional)
        </span>
        <textarea
          maxLength={300}
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="rounded-md border border-neutral-200 px-3 py-2"
          placeholder="Up to 300 characters"
        />
        <span className="text-xs text-neutral-500">
          {description.length}/300 characters
        </span>
      </label>
      {error ? (
        <p className="text-sm font-medium text-error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60"
      >
        {submitting ? "Saving…" : mode === "create" ? "Add skill" : "Save changes"}
      </button>
    </form>
  );
}