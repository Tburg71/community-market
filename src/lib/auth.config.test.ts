import { describe, expect, it } from "vitest";

import { authConfig } from "@/lib/auth.config";

describe("authConfig cookies (T10.3)", () => {
  it("sets HttpOnly, SameSite=Lax, and Secure in production on auth cookies", () => {
    for (const key of [
      "sessionToken",
      "callbackUrl",
      "csrfToken",
    ] as const) {
      const options = authConfig.cookies?.[key]?.options;
      expect(options?.httpOnly, key).toBe(true);
      expect(options?.sameSite, key).toBe("lax");
      expect(options?.secure, key).toBe(process.env.NODE_ENV === "production");
    }
  });
});