"use client";

import Link from "next/link";
import { useActionState } from "react";

import { signInAction, type AuthActionState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextField } from "@/components/ui/text-field";

const initialState: AuthActionState = {};

export function SignInForm({
  redirectTo = "/",
  title = "Welcome back",
  signupHref = "/signup",
}: {
  redirectTo?: string;
  title?: string;
  signupHref?: string;
}) {
  const [state, formAction] = useActionState(signInAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-6 px-4 py-6">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">{title}</h1>
      </div>
      {state.error ? (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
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
      <p className="text-center text-sm text-neutral-700">
        Don&apos;t have an account?{" "}
        <Link href={signupHref} className="font-semibold text-primary">
          Sign up
        </Link>
      </p>
    </form>
  );
}