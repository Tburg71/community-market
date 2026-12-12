"use client";

import { useRef, useState } from "react";

import { parseZipTagInput } from "@/lib/delivery-config/validation";

type ZipTagInputProps = {
  zips: string[];
  onChange: (zips: string[]) => void;
  disabled?: boolean;
};

export function ZipTagInput({ zips, onChange, disabled }: ZipTagInputProps) {
  const [draft, setDraft] = useState("");
  const [inlineError, setInlineError] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  /** After blur commits a ZIP, the next explicit Add on an empty draft is a no-op (PR #11). */
  const skipExplicitEmptyErrorRef = useRef(false);

  function addZip(raw: string, options?: { explicit?: boolean }) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (options?.explicit) {
        if (skipExplicitEmptyErrorRef.current) {
          skipExplicitEmptyErrorRef.current = false;
          return;
        }
        setInlineError("Enter a 5-digit US ZIP code");
      }
      return;
    }
    const zip = parseZipTagInput(raw);
    if (!zip) {
      setInlineError("Enter a 5-digit US ZIP code");
      return;
    }
    if (zips.includes(zip)) {
      setDraft("");
      setInlineError(null);
      if (!options?.explicit) {
        skipExplicitEmptyErrorRef.current = true;
      }
      return;
    }
    onChange([...zips, zip].sort());
    setDraft("");
    setInlineError(null);
    if (!options?.explicit) {
      skipExplicitEmptyErrorRef.current = true;
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-md border border-neutral-200 bg-white px-2 py-2">
        {zips.map((zip) => (
          <span
            key={zip}
            className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-1 text-sm text-neutral-900"
          >
            {zip}
            <button
              type="button"
              className="flex min-h-11 min-w-11 items-center justify-center text-neutral-700"
              aria-label={`Remove ZIP ${zip}`}
              disabled={disabled}
              onClick={() => onChange(zips.filter((z) => z !== zip))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          className="min-h-10 min-w-[6rem] flex-1 border-0 bg-transparent px-1 text-sm outline-none"
          inputMode="numeric"
          placeholder={zips.length ? "" : "62704"}
          value={draft}
          disabled={disabled}
          onChange={(e) => {
            setDraft(e.target.value);
            setInlineError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addZip(draft, { explicit: true });
            }
          }}
          onBlur={(e) => {
            if (
              addButtonRef.current &&
              e.relatedTarget === addButtonRef.current
            ) {
              return;
            }
            if (draft.trim()) addZip(draft);
          }}
        />
      </div>
      <button
        ref={addButtonRef}
        type="button"
        className="self-start text-sm font-semibold text-primary"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => addZip(draft, { explicit: true })}
      >
        + Add ZIP
      </button>
      {inlineError ? (
        <p className="text-sm text-danger">{inlineError}</p>
      ) : null}
    </div>
  );
}