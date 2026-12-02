import { describe, expect, it } from "vitest";

import {
  suggestSlugFromDisplayName,
  validateProducerSlug,
} from "@/lib/producer-profile/slug";

describe("producer profile slug", () => {
  it("suggests URL-safe slugs from display names", () => {
    expect(suggestSlugFromDisplayName("River Valley Farm")).toBe(
      "river-valley-farm",
    );
    expect(suggestSlugFromDisplayName("  Café & Co.  ")).toBe("cafe-co");
  });

  it("rejects invalid slugs", () => {
    expect(validateProducerSlug("ab")).toMatch(/3/);
    expect(validateProducerSlug("Bad Slug")).not.toBeNull();
    expect(validateProducerSlug("-start")).not.toBeNull();
    expect(validateProducerSlug("valid-slug-1")).toBeNull();
  });
});