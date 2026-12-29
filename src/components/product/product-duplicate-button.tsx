"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  productId: string;
};

export function ProductDuplicateButton({ productId }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function duplicate() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/products/${productId}/duplicate`, {
      method: "POST",
    });
    const json = (await res.json()) as { productId?: string; error?: string };
    if (!res.ok || !json.productId) {
      setError(json.error ?? "Could not duplicate product");
      setBusy(false);
      return;
    }
    router.push(
      `/producer/products/${json.productId}/edit?duplicated=1`,
    );
    router.refresh();
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        className="min-h-11 rounded-md border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-900 disabled:opacity-60"
        onClick={() => void duplicate()}
      >
        {busy ? "Duplicating…" : "Duplicate product"}
      </button>
      {error ? (
        <span className="text-xs text-danger" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}