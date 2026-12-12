"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";

import { TextField } from "@/components/ui/text-field";

export function SignUpForm({
  inviteCodeRequired = false,
}: {
  inviteCodeRequired?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const form = event.currentTarget;
    const formData = new FormData(form);

    const body = {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      displayName: String(formData.get("displayName") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      postalCode: String(formData.get("postalCode") ?? ""),
      inviteCode: String(formData.get("inviteCode") ?? ""),
    };

    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };

    if (!response.ok) {
      setError(payload.error ?? "Could not create account");
      setSubmitting(false);
      return;
    }

    const signInResult = await signIn("credentials", {
      email: body.email,
      password: body.password,
      redirect: false,
    });

    if (signInResult?.error) {
      setError("Account created but sign-in failed. Try signing in.");
      setSubmitting(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4 py-6">
      <h1 className="text-xl font-semibold text-neutral-900">Create account</h1>
      {error ? (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <TextField label="Display name" name="displayName" required autoComplete="name" />
      <TextField
        label="Email address"
        name="email"
        type="email"
        inputMode="email"
        required
        autoComplete="email"
      />
      <div>
        <TextField
          label="Phone number"
          name="phone"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
        />
        <p className="mt-1 text-sm text-neutral-700">
          We&apos;ll text you when your orders are ready.
        </p>
      </div>
      <div>
        <TextField
          label="ZIP code (optional)"
          name="postalCode"
          inputMode="numeric"
          pattern="\d{5}"
          autoComplete="postal-code"
        />
        <p className="mt-1 text-sm text-neutral-700">
          Used to show you delivery options. You can change this anytime.
        </p>
      </div>
      <TextField
        label="Password"
        name="password"
        type="password"
        minLength={8}
        required
        autoComplete="new-password"
      />
      <p className="-mt-2 text-sm text-neutral-500">8 characters minimum.</p>
      {inviteCodeRequired ? (
        <TextField label="Invite code" name="inviteCode" required />
      ) : null}
      <p className="text-xs leading-relaxed text-neutral-600">
        By creating an account, you agree to our{" "}
        <Link href="/terms" className="font-semibold text-primary">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-semibold text-primary">
          Privacy Policy
        </Link>
        .
      </p>
      <button
        type="submit"
        disabled={submitting}
        className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
      >
        {submitting ? "Please wait…" : "Create account"}
      </button>
      <p className="text-center text-sm text-neutral-700">
        Already have an account?{" "}
        <Link href="/signin" className="font-semibold text-primary">
          Sign in
        </Link>
      </p>
    </form>
  );
}