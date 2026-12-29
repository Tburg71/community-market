"use client";

import { useActionState } from "react";

import {
  adminSignInAction,
  type AdminAuthActionState,
} from "@/app/actions/admin-auth";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextField } from "@/components/ui/text-field";

const initialState: AdminAuthActionState = {};

export function AdminSignInForm({ redirectTo = "/admin" }: { redirectTo?: string }) {
  const [state, formAction] = useActionState(adminSignInAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-6 px-4 py-6">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Admin access</h1>
        <p className="mt-1 text-sm text-neutral-700">
          Sign in with an admin or founder account.
        </p>
      </div>
      {state.error ? (
        <p
          className={`rounded-md px-3 py-2 text-sm ${
            state.forbidden
              ? "bg-danger/10 text-danger"
              : "bg-danger/10 text-danger"
          }`}
          role="alert"
        >
          {state.error}
        </p>
      ) : null}
      <TextField
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <SubmitButton label="Sign in" />
    </form>
  );
}