"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import {
  MemberInlineSubmitError,
  MemberStickyCtaBar,
  memberStickyCtaContentPadding,
  useMemberStickyCtaErrorScroll,
} from "@/components/layout/member-sticky-cta-bar";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { evaluateDeliveryEligibility } from "@/lib/member/delivery-eligibility";
import type { ProducerDeliveryConfig } from "@prisma/client";

type SkillRow = {
  id: string;
  skill: string;
  description: string | null;
};

type ProductOption = { id: string; name: string };

type SkillsTradeOfferFormProps = {
  producerDisplayName: string;
  skills: SkillRow[];
  producerProducts: ProductOption[];
  memberPostalCode: string | null;
  deliveryConfig: ProducerDeliveryConfig | null;
  relatedSkills: SkillRow[];
};

export function SkillsTradeOfferForm({
  producerDisplayName,
  skills: initialSkills,
  producerProducts,
  memberPostalCode,
  deliveryConfig,
  relatedSkills,
}: SkillsTradeOfferFormProps) {
  const router = useRouter();
  const [skills, setSkills] = useState(initialSkills);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [productId, setProductId] = useState("");
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">(
    "pickup",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const delivery = useMemo(() => {
    const config = serializeDeliveryConfig(deliveryConfig);
    return evaluateDeliveryEligibility(
      {
        deliveryAvailable: config.deliveryAvailableDefault,
        deliveryRadiusZips: config.deliveryRadiusZips,
      },
      memberPostalCode,
    );
  }, [deliveryConfig, memberPostalCode]);

  const deliveryEligible = delivery.kind === "eligible";

  function removeSkill(id: string) {
    setSkills((prev) => prev.filter((row) => row.id !== id));
  }

  function addSkill(row: SkillRow) {
    if (skills.some((s) => s.id === row.id)) return;
    setSkills((prev) => [...prev, row]);
    setPickerOpen(false);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
  setNoteError(null);

    if (skills.length === 0) {
      setError("Select at least one skill.");
      return;
    }
    if (!note.trim()) {
      setNoteError("Describe what you can offer.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saleChannel: "trade",
          paymentPreference: "trade",
          skillWantedIds: skills.map((row) => row.id),
          memberNote: note.trim(),
          fulfillmentMethod: fulfillment,
          productId: productId || null,
          batchId: null,
        }),
      });
      const data: { error?: string; ref?: string } = await response
        .json()
        .catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not send offer.");
        return;
      }
      if (data.ref) {
        router.push(`/order/${data.ref}/confirmed`);
        return;
      }
      router.push("/activity");
    } catch {
      setError("Could not send offer.");
    } finally {
      setSubmitting(false);
    }
  }

  const addableRelated = relatedSkills.filter(
    (row) => !skills.some((s) => s.id === row.id),
  );

  const submitErrorRef = useRef<HTMLDivElement>(null);
  const noteErrorRef = useRef<HTMLParagraphElement>(null);
  const inlineSubmitError = error ?? null;
  useMemberStickyCtaErrorScroll(inlineSubmitError, submitErrorRef);
  useMemberStickyCtaErrorScroll(noteError, noteErrorRef);

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex flex-col gap-6 p-4 ${memberStickyCtaContentPadding(false)}`}
    >
      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">TO</h2>
        <p className="mt-1 text-sm font-semibold text-neutral-900">
          {producerDisplayName}
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {skills.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm"
            >
              <span>{row.skill}</span>
              <button
                type="button"
                className="min-h-11 min-w-11 text-lg text-neutral-500"
                aria-label={`Remove ${row.skill}`}
                onClick={() => removeSkill(row.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        {skills.length === 0 ? (
          <p className="mt-2 text-sm text-error">Select at least one skill.</p>
        ) : null}
        {addableRelated.length > 0 ? (
          <button
            type="button"
            className="mt-3 text-sm font-semibold text-primary"
            onClick={() => setPickerOpen((open) => !open)}
          >
            + Add another skill from {producerDisplayName.split(" ")[0]}&apos;s
          </button>
        ) : null}
        {pickerOpen ? (
          <ul className="mt-2 flex flex-col gap-2 rounded-md border border-neutral-200 bg-neutral-50 p-2">
            {addableRelated.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="min-h-11 w-full rounded-md bg-white px-3 text-left text-sm"
                  onClick={() => addSkill(row)}
                >
                  {row.skill}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          YOUR OFFER
        </h2>
        <textarea
          required
          rows={4}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="mt-2 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
          placeholder="Describe what you can offer"
        />
        {noteError ? (
          <p ref={noteErrorRef} className="mt-1 text-sm text-danger" role="alert">
            {noteError}
          </p>
        ) : (
          <p className="mt-1 text-xs text-neutral-500">
            Describe what you can offer. This is how the producer will decide
            whether to accept.
          </p>
        )}
      </section>

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          FULFILLMENT
        </h2>
        <div className="mt-2 flex flex-col gap-2">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="radio"
              name="fulfillment"
              checked={fulfillment === "pickup"}
              onChange={() => setFulfillment("pickup")}
            />
            Pickup
          </label>
          <label
            className={`flex min-h-11 items-center gap-2 text-sm ${
              deliveryEligible ? "" : "text-neutral-400"
            }`}
          >
            <input
              type="radio"
              name="fulfillment"
              disabled={!deliveryEligible}
              checked={fulfillment === "delivery"}
              onChange={() => setFulfillment("delivery")}
            />
            Delivery
            {!deliveryEligible ? (
              <span className="text-xs">(not available to your ZIP)</span>
            ) : null}
          </label>
        </div>
      </section>

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">FOR</h2>
        <p className="mt-1 text-sm text-neutral-700">This offer is for:</p>
        <select
          value={productId}
          onChange={(event) => setProductId(event.target.value)}
          className="mt-2 min-h-11 w-full rounded-md border border-neutral-200 px-3 text-sm"
        >
          <option value="">Any product (negotiate later)</option>
          {producerProducts.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>
      </section>

      {inlineSubmitError ? (
        <MemberInlineSubmitError ref={submitErrorRef}>
          {inlineSubmitError}
        </MemberInlineSubmitError>
      ) : null}

      <MemberStickyCtaBar>
        <button
          type="submit"
          disabled={submitting}
          className="flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? "Sending…" : "Send offer"}
        </button>
      </MemberStickyCtaBar>
    </form>
  );
}