"use client";

import { FoodFulfillmentKind, ProductGrouping, SizeUnit } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  ProductCoreFields,
  type ProductCoreValues,
} from "@/components/product/product-core-fields";
import { FoodFulfillmentKindFields } from "@/components/product/food-fulfillment-kind-fields";
import {
  ProductMediaUploader,
  type StagedMedia,
} from "@/components/product/product-media-uploader";
import { validateProductPublishable } from "@/lib/product/product-validation";

type ProductPayload = {
  id?: string;
  status?: "draft" | "active" | "paused";
  name: string;
  description: string | null;
  grouping: ProductGrouping;
  foodFulfillmentKind: FoodFulfillmentKind | null;
  sizeValue: string;
  sizeUnit: SizeUnit;
  sizeUnitNote: string | null;
  channels: {
    buyNow: { enabled: boolean; priceCents: number | null };
    trade: { enabled: boolean };
    auction: { enabled: boolean };
  };
  defaultBatchQuantity: number | null;
  deliveryAvailable: boolean;
  media: Array<{ id: string; kind: "image" | "video"; url: string }>;
  mediaUploadIds: string[];
};

export type ProductCapacityUi = {
  atActiveCap: boolean;
  activeCount: number;
  activeLimit: number;
};

type Props = {
  mode: "create" | "edit";
  initial?: ProductPayload;
  caps: { maxImages: number; maxVideos: number; maxVideoSeconds: number };
  capacity?: ProductCapacityUi;
};

function dollarsFromCents(cents: number | null | undefined): string {
  if (cents == null || cents <= 0) return "";
  return (cents / 100).toFixed(2);
}

function centsFromDollars(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number.parseFloat(trimmed);
  if (Number.isNaN(num) || num <= 0) return null;
  return Math.round(num * 100);
}

export function ProductEditor({ mode, initial, caps, capacity }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"core" | "more">("core");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<
    "draft" | "publish" | "paused" | null
  >(null);
  const isDraft =
    mode === "create" || initial?.status === "draft" || initial?.status == null;

  const [core, setCore] = useState<ProductCoreValues>(() => ({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    grouping: initial?.grouping ?? "food",
    sizeValue: initial?.sizeValue ?? "1",
    sizeUnit: initial?.sizeUnit ?? "lb",
    sizeUnitNote: initial?.sizeUnitNote ?? "",
    priceDollars: dollarsFromCents(initial?.channels.buyNow.priceCents),
    acceptTrade: initial?.channels.trade.enabled ?? false,
    auctionEnabled: initial?.channels.auction.enabled ?? false,
  }));

  const [more, setMore] = useState({
    deliveryAvailable: initial?.deliveryAvailable ?? false,
    defaultBatchQuantity: initial?.defaultBatchQuantity?.toString() ?? "",
    foodFulfillmentKind: initial?.foodFulfillmentKind ?? null,
  });

  const [stagedMedia, setStagedMedia] = useState<StagedMedia[]>(() => {
    const ids = initial?.mediaUploadIds ?? [];
    return ids.map((uploadId, index) => {
      const media = initial?.media[index];
      return {
        uploadId,
        kind: media?.kind ?? "image",
        previewUrl: media?.kind === "image" ? media.url : undefined,
        posterUrl: media?.kind === "video" ? undefined : undefined,
      };
    });
  });

  const mediaUploadIds = useMemo(
    () => stagedMedia.map((s) => s.uploadId),
    [stagedMedia],
  );

  const publishValidation = useMemo(() => {
    return validateProductPublishable({
      priceCents: centsFromDollars(core.priceDollars),
      acceptTrade: core.acceptTrade,
      auctionEnabled: core.auctionEnabled,
      sizeUnit: core.sizeUnit,
      sizeUnitNote:
        core.sizeUnit === "other" ? core.sizeUnitNote.trim() || null : null,
    });
  }, [core]);

  const canPublish = publishValidation.ok && !capacity?.atActiveCap;
  const showPausedCreate =
    mode === "create" && capacity?.atActiveCap === true;

  async function handleSubmit(intent: "draft" | "publish" | "paused") {
    setFormError(null);
    setFieldErrors({});
    setSubmitting(intent);
    const body = {
      name: core.name.trim(),
      description: core.description.trim() || null,
      grouping: core.grouping,
      foodFulfillmentKind:
        core.grouping === "food" ? more.foodFulfillmentKind : null,
      sizeValue: Number.parseFloat(core.sizeValue),
      sizeUnit: core.sizeUnit,
      sizeUnitNote:
        core.sizeUnit === "other" ? core.sizeUnitNote.trim() || null : null,
      priceCents: centsFromDollars(core.priceDollars),
      acceptTrade: core.acceptTrade,
      auctionEnabled: core.auctionEnabled,
      deliveryAvailable: more.deliveryAvailable,
      defaultBatchQuantity: more.defaultBatchQuantity.trim()
        ? Number.parseInt(more.defaultBatchQuantity, 10)
        : null,
      mediaUploadIds,
      ...(intent === "publish" ? { publish: true } : {}),
      ...(intent === "paused" ? { status: "paused" as const } : {}),
    };

    const url =
      mode === "create" ? "/api/products" : `/api/products/${initial?.id}`;
    const method = mode === "create" ? "POST" : "PATCH";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as {
      error?: string;
      details?: { fieldErrors?: Record<string, string[]> };
      product?: { id: string };
    };

    if (!res.ok) {
      if (json.details?.fieldErrors) {
        const next: Record<string, string> = {};
        for (const [key, messages] of Object.entries(json.details.fieldErrors)) {
          if (messages[0]) next[key] = messages[0];
        }
        setFieldErrors(next);
      }
      setFormError(json.error ?? "Could not save product");
      setSubmitting(null);
      return;
    }

    setSubmitting(null);
    const id = json.product?.id ?? initial?.id;
    if (id) {
      router.push(`/producer/products/${id}?saved=1`);
      router.refresh();
    }
  }

  return (
    <form
      className="flex flex-col gap-4 pb-24"
      onSubmit={(e) => {
        e.preventDefault();
      }}
    >
      <div className="flex gap-2">
        <button
          type="button"
          className={`min-h-11 flex-1 rounded-md border text-sm font-semibold ${
            tab === "core"
              ? "border-primary bg-primary-tint text-primary"
              : "border-neutral-200 bg-white"
          }`}
          onClick={() => setTab("core")}
        >
          Core
        </button>
        <button
          type="button"
          className={`min-h-11 flex-1 rounded-md border text-sm font-semibold ${
            tab === "more"
              ? "border-primary bg-primary-tint text-primary"
              : "border-neutral-200 bg-white"
          }`}
          onClick={() => setTab("more")}
        >
          More options
        </button>
      </div>

      {tab === "core" ? (
        <ProductCoreFields
          values={core}
          onChange={(next) => {
            setCore(next);
            if (next.grouping === "livestock") {
              setMore((m) => ({ ...m, foodFulfillmentKind: null }));
            }
          }}
          fieldErrors={fieldErrors}
        />
      ) : (
        <>
          <ProductMediaUploader
            productId={initial?.id}
            maxImages={caps.maxImages}
            maxVideos={caps.maxVideos}
            maxVideoSeconds={caps.maxVideoSeconds}
            staged={stagedMedia}
            onChange={setStagedMedia}
          />
          {core.grouping === "food" ? (
            <FoodFulfillmentKindFields
              value={more.foodFulfillmentKind}
              onChange={(foodFulfillmentKind) =>
                setMore((m) => ({ ...m, foodFulfillmentKind }))
              }
              error={fieldErrors.foodFulfillmentKind}
            />
          ) : null}
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={more.deliveryAvailable}
              onChange={(e) =>
                setMore({ ...more, deliveryAvailable: e.target.checked })
              }
            />
            Offer delivery for this product
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold text-neutral-900">
              Default batch quantity
            </span>
            <input
              className="min-h-11 rounded-md border border-neutral-200 bg-white px-3"
              inputMode="numeric"
              value={more.defaultBatchQuantity}
              onChange={(e) =>
                setMore({ ...more, defaultBatchQuantity: e.target.value })
              }
            />
          </label>
        </>
      )}

      {formError ? <p className="text-sm text-danger">{formError}</p> : null}

      <div className="flex flex-col gap-2">
        {tab === "core" ? (
          <button
            type="button"
            className="min-h-11 text-sm font-semibold text-primary"
            onClick={() => setTab("more")}
          >
            More options →
          </button>
        ) : null}
        {isDraft ? (
          <>
            <button
              type="button"
              disabled={submitting != null || !canPublish}
              className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white disabled:opacity-60"
              onClick={() => void handleSubmit("publish")}
            >
              {submitting === "publish" ? "Publishing…" : "Publish"}
            </button>
            {!canPublish && capacity?.atActiveCap ? (
              <p className="text-sm text-neutral-600">
                Active listing limit reached ({capacity.activeCount}/
                {capacity.activeLimit}). Pause another product or contact us to
                upgrade.
              </p>
            ) : !canPublish && !publishValidation.ok ? (
              <p className="text-sm text-neutral-600">{publishValidation.error}</p>
            ) : null}
            <button
              type="button"
              disabled={submitting != null}
              className="flex h-12 w-full items-center justify-center rounded-md border border-neutral-200 bg-white text-base font-semibold text-neutral-900 disabled:opacity-60"
              onClick={() => void handleSubmit("draft")}
            >
              {submitting === "draft" ? "Saving…" : "Save draft"}
            </button>
            {showPausedCreate ? (
              <button
                type="button"
                disabled={submitting != null || !core.name.trim()}
                className="flex h-12 w-full items-center justify-center rounded-md border border-amber-300 bg-amber-50 text-base font-semibold text-amber-950 disabled:opacity-60"
                onClick={() => void handleSubmit("paused")}
              >
                {submitting === "paused" ? "Saving…" : "Save as paused"}
              </button>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            disabled={submitting != null}
            className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white disabled:opacity-60"
            onClick={() => void handleSubmit("draft")}
          >
            {submitting === "draft" ? "Saving…" : "Save"}
          </button>
        )}
        {mode === "edit" ? (
          <Link
            href={`/producer/products/${initial?.id}`}
            className="min-h-11 flex items-center justify-center text-sm text-neutral-700"
          >
            Cancel
          </Link>
        ) : null}
      </div>
    </form>
  );
}