"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import type { ProducerOnboardingState } from "@/lib/producer-onboarding/types";

import {
  StepFirstBatch,
  type BatchStepValues,
} from "./step-first-batch";
import {
  StepFirstProduct,
  type ProductStepValues,
} from "./step-first-product";
import {
  StepPickupLocation,
  type PickupStepValues,
} from "./step-pickup-location";
import { WizardFooter } from "./wizard-footer";
import { WizardShell } from "./wizard-shell";

type LocationOption = { id: string; label: string };
type ProductOption = { id: string; name: string };

type Props = {
  initialOnboarding: ProducerOnboardingState;
  locations: LocationOption[];
  products: ProductOption[];
};

type FieldErrors = Record<string, string>;

function flattenApiErrors(details: {
  fieldErrors?: Record<string, string[]>;
}): FieldErrors {
  const out: FieldErrors = {};
  for (const [key, messages] of Object.entries(details.fieldErrors ?? {})) {
    if (messages?.[0]) out[key] = messages[0];
  }
  return out;
}

function defaultPickupDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

function dollarsToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number.parseFloat(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

export function ProducerWizard({
  initialOnboarding,
  locations,
  products,
}: Props) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(
    initialOnboarding.currentStep as 1 | 2 | 3,
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [continuing, setContinuing] = useState(false);
  const [skipping, setSkipping] = useState(false);

  const [pickup, setPickup] = useState<PickupStepValues>({
    label: "",
    streetAddress: "",
    city: "",
    state: "",
    postalCode: "",
    notes: "",
    pickupHours: [
      { day_of_week: "saturday", start_time: "09:00", end_time: "12:00" },
    ],
  });

  const [product, setProduct] = useState<ProductStepValues>({
    name: "",
    description: "",
    grouping: "food",
    sizeValue: "1",
    sizeUnit: "lb",
    sizeUnitNote: "",
    priceDollars: "",
    acceptTrade: false,
  });

  const [batch, setBatch] = useState<BatchStepValues>({
    mode: "batch",
    productionQuantity: "10",
    pickupDate: defaultPickupDate(),
    leadTimeDays: "3",
    maxUnitsPerPickupDay: "",
    maxPickupDaysAhead: "",
    closePattern: "24h_before",
    productId: products[0]?.id ?? "",
    pickupLocationId: locations[0]?.id ?? "",
  });

  const [localLocations, setLocalLocations] =
    useState<LocationOption[]>(locations);
  const [localProducts, setLocalProducts] =
    useState<ProductOption[]>(products);

  const stepTitle = useMemo(() => {
    if (step === 1) return "Create your pickup location";
    if (step === 2) return "Create your first product";
    return "Create your first batch";
  }, [step]);

  async function patchOnboarding(
    body: { action: "skip" } | { action: "complete_step"; step: number },
  ) {
    const response = await fetch("/api/producer/onboarding", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error("Could not update onboarding");
    }
  }

  async function handleSkip() {
    setSkipping(true);
    setFormError(null);
    try {
      await patchOnboarding({ action: "skip" });
      router.push("/producer");
      router.refresh();
    } catch {
      setFormError("Could not save progress. Try again.");
    } finally {
      setSkipping(false);
    }
  }

  async function handleStep1() {
    setContinuing(true);
    setFormError(null);
    setFieldErrors({});
    const body = {
      label: pickup.label.trim() || null,
      streetAddress: pickup.streetAddress.trim(),
      city: pickup.city.trim(),
      state: pickup.state.trim(),
      postalCode: pickup.postalCode.trim(),
      notes: pickup.notes.trim() || null,
      pickupHours: pickup.pickupHours,
    };
    const response = await fetch("/api/pickup-locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setContinuing(false);
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      if (response.status === 422 && payload.details) {
        setFieldErrors(flattenApiErrors(payload.details));
        return;
      }
      setFormError(payload.error ?? "Could not save pickup location.");
      return;
    }
    const payload: {
      location: { id: string; label: string | null; streetAddress: string };
    } = await response.json();
    setLocalLocations((prev) => [
      ...prev,
      {
        id: payload.location.id,
        label: payload.location.label ?? payload.location.streetAddress,
      },
    ]);
    setBatch((b) => ({ ...b, pickupLocationId: payload.location.id }));
    await patchOnboarding({ action: "complete_step", step: 1 });
    setStep(2);
  }

  async function handleStep2() {
    setContinuing(true);
    setFormError(null);
    setFieldErrors({});
    const priceCents = dollarsToCents(product.priceDollars);
    const sizeValue = Number.parseFloat(product.sizeValue);
    const response = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: product.name.trim(),
        description: product.description.trim() || null,
        grouping: product.grouping,
        sizeValue,
        sizeUnit: product.sizeUnit,
        sizeUnitNote: product.sizeUnitNote.trim() || null,
        priceCents,
        acceptTrade: product.acceptTrade,
        publish: true,
      }),
    });
    setContinuing(false);
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      if (response.status === 422 && payload.details) {
        setFieldErrors(flattenApiErrors(payload.details));
        return;
      }
      setFormError(payload.error ?? "Could not save product.");
      return;
    }
    const payload: { product: { id: string; name: string } } =
      await response.json();
    setLocalProducts((prev) => [
      ...prev,
      { id: payload.product.id, name: payload.product.name },
    ]);
    setBatch((b) => ({ ...b, productId: payload.product.id }));
    await patchOnboarding({ action: "complete_step", step: 2 });
    setStep(3);
  }

  async function handleStep3() {
    if (!batch.productId || !batch.pickupLocationId) {
      setFormError(
        "Create a pickup location and product first, or go back to earlier steps.",
      );
      return;
    }
    setContinuing(true);
    setFormError(null);
    setFieldErrors({});
    const quantity =
      batch.mode === "batch"
        ? Number.parseInt(batch.productionQuantity, 10)
        : batch.productionQuantity.trim() !== ""
          ? Number.parseInt(batch.productionQuantity, 10)
          : null;
    const leadTimeDays =
      batch.mode === "made_to_order"
        ? Number.parseInt(batch.leadTimeDays, 10)
        : undefined;
    const maxUnitsPerPickupDay =
      batch.mode === "made_to_order" && batch.maxUnitsPerPickupDay.trim() !== ""
        ? Number.parseInt(batch.maxUnitsPerPickupDay, 10)
        : null;
    const maxPickupDaysAhead =
      batch.mode === "made_to_order" && batch.maxPickupDaysAhead.trim() !== ""
        ? Number.parseInt(batch.maxPickupDaysAhead, 10)
        : null;
    const response = await fetch("/api/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: batch.productId,
        pickupLocationId: batch.pickupLocationId,
        mode: batch.mode,
        productionQuantity: quantity,
        ...(batch.mode === "batch"
          ? { pickupDate: batch.pickupDate }
          : {
              leadTimeDays,
              maxUnitsPerPickupDay,
              maxPickupDaysAhead,
            }),
        closePattern: batch.closePattern,
      }),
    });
    setContinuing(false);
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      if (response.status === 422 && payload.details) {
        setFieldErrors(flattenApiErrors(payload.details));
        return;
      }
      setFormError(payload.error ?? "Could not create batch.");
      return;
    }
    await patchOnboarding({ action: "complete_step", step: 3 });
    router.push("/producer?welcome=1");
    router.refresh();
  }

  async function handleContinue() {
    if (step === 1) await handleStep1();
    else if (step === 2) await handleStep2();
    else await handleStep3();
  }

  return (
    <WizardShell
      step={step}
      title={stepTitle}
      footer={
        <WizardFooter
          showBack={step > 1}
          onBack={() => setStep((step - 1) as 1 | 2 | 3)}
          onSkip={handleSkip}
          onContinue={handleContinue}
          continueLabel={step === 3 ? "Finish setup" : "Continue"}
          continuing={continuing}
          skipping={skipping}
        />
      }
    >
      {formError ? (
        <p className="text-sm text-danger" role="alert">
          {formError}
        </p>
      ) : null}
      {step === 1 ? (
        <StepPickupLocation
          values={pickup}
          onChange={setPickup}
          fieldErrors={fieldErrors}
        />
      ) : null}
      {step === 2 ? (
        <StepFirstProduct
          values={product}
          onChange={setProduct}
          fieldErrors={fieldErrors}
        />
      ) : null}
      {step === 3 ? (
        <StepFirstBatch
          values={batch}
          onChange={setBatch}
          fieldErrors={fieldErrors}
          products={localProducts}
          locations={localLocations}
        />
      ) : null}
    </WizardShell>
  );
}