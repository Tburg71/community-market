"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

import { auth, signIn, signOut } from "@/lib/auth";
import { hasAdminAccess } from "@/lib/roles";
import { safeRelativeRedirectPath } from "@/lib/security/safe-redirect";

import type { AuthActionState } from "./auth";

export type AdminAuthActionState = AuthActionState & {
  forbidden?: boolean;
};

export async function adminSignInAction(
  _prev: AdminAuthActionState,
  formData: FormData,
): Promise<AdminAuthActionState> {
  const redirectTo = safeRelativeRedirectPath(
    String(formData.get("redirectTo") ?? "/admin"),
    "/admin",
  );
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid email or password" };
    }
    throw error;
  }

  const session = await auth();
  if (!hasAdminAccess(session?.user?.roles)) {
    await signOut({ redirect: false });
    return {
      forbidden: true,
      error: "Forbidden — admin access only (403).",
    };
  }

  redirect(redirectTo);
}