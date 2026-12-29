"use client";

type ToggleRowProps = {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
};

export function ToggleRow({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: ToggleRowProps) {
  return (
    <label
      className={`flex min-h-11 items-start justify-between gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-3 ${
        disabled ? "opacity-70" : ""
      }`}
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold text-neutral-900">{label}</span>
        {description ? (
          <span className="text-sm text-neutral-600">{description}</span>
        ) : null}
      </span>
      <input
        type="checkbox"
        className="mt-1 h-6 w-11 shrink-0 accent-primary"
        checked={checked}
        disabled={disabled || !onChange}
        onChange={(event) => onChange?.(event.target.checked)}
        aria-label={label}
      />
    </label>
  );
}