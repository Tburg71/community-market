import { describe, expect, it } from "vitest";
import sharp from "sharp";

import {
  resolveReadyImageUrl,
  serializeImageVariantUrls,
} from "@/lib/media/image-variant-urls";
import { generateImageVariants } from "@/lib/media/image-variants";

describe("resolveReadyImageUrl", () => {
  it("picks a variant URL from processed JSON", () => {
    const processed = serializeImageVariantUrls({
      thumb: "https://cdn.example/thumb.webp",
      card: "https://cdn.example/card.webp",
      hero: "https://cdn.example/hero.webp",
      avif: {
        thumb: "https://cdn.example/thumb.avif",
        card: "https://cdn.example/card.avif",
        hero: "https://cdn.example/hero.avif",
      },
    });
    expect(
      resolveReadyImageUrl({ processedUrl: processed, sourceUrl: "https://old" }),
    ).toBe("https://cdn.example/thumb.webp");
    expect(
      resolveReadyImageUrl(
        { processedUrl: processed, sourceUrl: "https://old" },
        "card",
      ),
    ).toBe("https://cdn.example/card.webp");
    expect(
      resolveReadyImageUrl(
        { processedUrl: processed, sourceUrl: "https://old" },
        "hero",
      ),
    ).toBe("https://cdn.example/hero.webp");
  });

  it("falls back to sourceUrl when not processed yet", () => {
    expect(
      resolveReadyImageUrl({
        processedUrl: null,
        sourceUrl: "https://cdn.example/source.webp",
      }),
    ).toBe("https://cdn.example/source.webp");
  });
});

describe("generateImageVariants", () => {
  it("creates thumb, card, and hero outputs", async () => {
    const source = await sharp({
      create: {
        width: 3000,
        height: 2000,
        channels: 3,
        background: "#336633",
      },
    })
      .webp()
      .toBuffer();

    const variants = await generateImageVariants(source);
    expect(variants.thumb.webp.length).toBeGreaterThan(0);
    expect(variants.card.webp.length).toBeGreaterThan(0);
    expect(variants.hero.webp.length).toBeGreaterThan(0);
    expect(variants.hero.avif.length).toBeGreaterThan(0);
  });
});