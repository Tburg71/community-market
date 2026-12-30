import type { InputHTMLAttributes } from "react";

export function TextField({
  label,
  error,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
}) {
  const fieldId = id ?? props.name ?? label;
  const errorId = error ? `${fieldId}-error` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm font-semibold text-neutral-900">
        {label}
        {props.required ? <span className="text-danger"> *</span> : null}
      </label>
      <input
        id={fieldId}
        data-field={props.name ?? fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        className={`h-11 w-full rounded-md border bg-white px-3 text-base text-neutral-900 ${
          error ? "border-danger" : "border-neutral-200"
        }`}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}