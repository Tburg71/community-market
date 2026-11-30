import { describe, expect, it } from "vitest";
import sharp from "sharp";

import { generateImageVariants } from "@/lib/media/image-variants";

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