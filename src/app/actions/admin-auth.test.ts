import { beforeEach, describe, expect, it, vi } from "vitest";

const redirect = vi.fn();
const signIn = vi.fn();
const signOut = vi.fn();
const auth = vi.fn();

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {
    type = "CredentialsSignin";
  },
}));

vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => {
    redirect(...args);
    throw new Error("NEXT_REDIRECT");
  },
}));

vi.mock("@/lib/auth", () => ({
  signIn: (...args: unknown[]) => signIn(...args),
  signOut: (...args: unknown[]) => signOut(...args),
  auth: () => auth(),
}));

import { adminSignInAction } from "./admin-auth";

describe("adminSignInAction redirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signIn.mockResolvedValue(undefined);
    auth.mockResolvedValue({ user: { roles: ["admin"] } });
  });

  it("redirects only to safe relative paths", async () => {
    const formData = new FormData();
    formData.set("email", "admin@example.com");
    formData.set("password", "secret");
    formData.set("redirectTo", "https://evil.example/phish");

    await expect(adminSignInAction({}, formData)).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/admin");
  });

  it("honors in-app redirectTo when safe", async () => {
    const formData = new FormData();
    formData.set("email", "admin@example.com");
    formData.set("password", "secret");
    formData.set("redirectTo", "/admin/users");

    await expect(adminSignInAction({}, formData)).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/admin/users");
  });
});