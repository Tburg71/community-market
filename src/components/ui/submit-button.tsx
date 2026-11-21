"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white transition-colors duration-150 hover:bg-primary-hover disabled:opacity-60"
    >
      {pending ? "Please wait…" : label}
    </button>
  );
}