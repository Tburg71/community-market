import { describe, expect, it } from "vitest";

import {
  canReadMediaObjectKey,
  classifyMediaObjectKey,
} from "@/lib/media/media-file-access";

describe("media file access", () => {
  it("classifies public product keys", () => {
    expect(classifyMediaObjectKey("products/p1/u1/hero.webp")).toBe("public");
  });

  it("classifies owner-scoped keys", () => {
    expect(classifyMediaObjectKey("payment-qr/p1/u1/hero.webp")).toBe("owner");
    expect(classifyMediaObjectKey("uploads/p1/u1/source.webp")).toBe("owner");
    expect(
      classifyMediaObjectKey("problem-reports/member-1/up-1/hero.webp"),
    ).toBe("owner");
  });

  it("denies traversal and unknown prefixes", () => {
    expect(classifyMediaObjectKey("../etc/passwd")).toBe("deny");
    expect(classifyMediaObjectKey("secrets/key")).toBe("deny");
  });

  it("allows owner and admin for payment QR", () => {
    const key = "payment-qr/producer-1/up-1/hero.webp";
    expect(
      canReadMediaObjectKey(key, { userId: "producer-1", roles: ["producer"] }),
    ).toBe(true);
    expect(
      canReadMediaObjectKey(key, { userId: "other", roles: ["member"] }),
    ).toBe(false);
    expect(
      canReadMediaObjectKey(key, { userId: null, roles: ["admin"] }),
    ).toBe(true);
  });

  it("allows submitter and admin for problem report screenshots", () => {
    const key = "problem-reports/member-1/up-1/thumb.webp";
    expect(
      canReadMediaObjectKey(key, { userId: "member-1", roles: ["member"] }),
    ).toBe(true);
    expect(
      canReadMediaObjectKey(key, { userId: "other", roles: ["member"] }),
    ).toBe(false);
    expect(
      canReadMediaObjectKey(key, { userId: null, roles: undefined }),
    ).toBe(false);
    expect(
      canReadMediaObjectKey(key, { userId: "admin-person", roles: ["admin"] }),
    ).toBe(true);
  });

  it("allows anyone for product catalog images", () => {
    expect(
      canReadMediaObjectKey("products/p1/u1/hero.webp", {
        userId: null,
        roles: undefined,
      }),
    ).toBe(true);
  });
});