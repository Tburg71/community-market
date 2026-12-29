"use client";

import { useEffect, useState, type FormEventHandler } from "react";

import { ToggleRow } from "@/components/ui/toggle-row";
import { SubmitButton } from "@/components/ui/submit-button";

type Preferences = {
  keywordAlertsEnabled: boolean;
  productSubscriptionsEnabled: boolean;
  orderUpdatesEnabled: true;
  bidUpdatesEnabled: true;
  pickupRemindersEnabled: true;
  marketingFavoritesEnabled: false;
};

export function SmsPreferencesForm() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [keywordAlertsEnabled, setKeywordAlertsEnabled] = useState(true);
  const [productSubscriptionsEnabled, setProductSubscriptionsEnabled] =
    useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/settings/sms");
      if (!res.ok) {
        if (!cancelled) {
          setError("Could not load SMS preferences.");
          setLoading(false);
        }
        return;
      }
      const data = (await res.json()) as { preferences: Preferences };
      if (cancelled) return;
      setPrefs(data.preferences);
      setKeywordAlertsEnabled(data.preferences.keywordAlertsEnabled);
      setProductSubscriptionsEnabled(
        data.preferences.productSubscriptionsEnabled,
      );
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const onSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const res = await fetch("/api/settings/sms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        keywordAlertsEnabled,
        productSubscriptionsEnabled,
      }),
    });

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(body?.error ?? "Could not save preferences.");
      return;
    }

    const data = (await res.json()) as { preferences: Preferences };
    setPrefs(data.preferences);
    setSaved(true);
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading SMS preferences…
      </p>
    );
  }

  if (!prefs) {
    return <p className="px-4 py-6 text-sm text-danger">{error}</p>;
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 px-4 py-4 pb-24">
      <ToggleRow
        label="Order updates"
        description="We'll text you when your orders are ready, accepted, or cancelled. Cannot be disabled."
        checked
        disabled
      />
      <ToggleRow
        label="Bid updates"
        description="When you win a bid or need to confirm. Cannot be disabled."
        checked
        disabled
      />
      <ToggleRow
        label="Pickup reminders"
        description="A reminder on the morning of pickup."
        checked
        disabled
      />
      <ToggleRow
        label="Keyword alerts"
        description="When products or skills match your keywords. Up to 5 per day."
        checked={keywordAlertsEnabled}
        onChange={setKeywordAlertsEnabled}
      />
      <ToggleRow
        label="Product batch alerts"
        description="When you're subscribed and a producer opens a new batch."
        checked={productSubscriptionsEnabled}
        onChange={setProductSubscriptionsEnabled}
      />
      <ToggleRow
        label="Marketing messages"
        description="Batch openings from favorites (coming in a later release)."
        checked={false}
        disabled
      />

      <p className="text-sm text-neutral-600">
        Reply STOP to any text to opt out of marketing messages.
      </p>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {saved ? (
        <p className="text-sm text-primary" role="status">
          Preferences saved.
        </p>
      ) : null}

      <div className="sticky bottom-20">
        <SubmitButton label="Save" />
      </div>
    </form>
  );
}