"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEventHandler } from "react";

import { TextField } from "@/components/ui/text-field";
import { SubmitButton } from "@/components/ui/submit-button";

type Profile = {
  displayName: string;
  email: string;
  phoneE164: string;
  postalCode: string | null;
};

export function MemberProfileForm() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/member/profile");
      if (!res.ok) {
        if (!cancelled) {
          setError("Could not load profile.");
          setLoading(false);
        }
        return;
      }
      const data = (await res.json()) as { profile: Profile };
      if (cancelled) return;
      setProfile(data.profile);
      setDisplayName(data.profile.displayName);
      setPostalCode(data.profile.postalCode ?? "");
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const onSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    setSaved(false);
    const zipRaw = formData.get("postalCode");
    const patch = {
      displayName: String(formData.get("displayName") ?? "").trim(),
      postalCode:
        typeof zipRaw === "string" && zipRaw.trim() === ""
          ? null
          : String(zipRaw ?? "").trim(),
    };

    const res = await fetch("/api/member/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(body?.error ?? "Could not save profile.");
      return;
    }

    const data = (await res.json()) as { profile: Profile };
    setProfile(data.profile);
    setPostalCode(data.profile.postalCode ?? "");
    setSaved(true);
    router.refresh();
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading profile…
      </p>
    );
  }

  if (!profile) {
    return <p className="px-4 py-6 text-sm text-danger">{error}</p>;
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4 py-4 pb-24">
      <TextField
        label="Display name"
        name="displayName"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        required
      />

      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-neutral-900">Email</span>
        <p className="rounded-md border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-neutral-700">
          {profile.email}
        </p>
      </div>

      <TextField
        label="Phone"
        name="phone"
        value={profile.phoneE164}
        readOnly
      />
      <p className="-mt-2 text-sm text-neutral-500">
        Contact support to change your phone number.
      </p>

      <TextField
        label="ZIP code"
        name="postalCode"
        value={postalCode}
        onChange={(e) => setPostalCode(e.target.value)}
        inputMode="numeric"
        pattern="\d{5}"
        maxLength={5}
      />
      <p className="-mt-2 text-sm text-neutral-500">
        Used to show delivery options.
      </p>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {saved ? (
        <p className="text-sm font-semibold text-primary" role="status">
          Saved.
        </p>
      ) : null}

      <div className="sticky bottom-20">
        <SubmitButton label="Save changes" />
      </div>
    </form>
  );
}