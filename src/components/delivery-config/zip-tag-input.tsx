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

  function addZip(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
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
      return;
    }
    onChange([...zips, zip].sort());
    setDraft("");
    setInlineError(null);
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
              className="min-h-8 min-w-8 text-neutral-600"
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
              addZip(draft);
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
        onClick={() => addZip(draft)}
      >
        + Add ZIP
      </button>
      {inlineError ? (
        <p className="text-sm text-danger">{inlineError}</p>
      ) : null}
    </div>
  );
}