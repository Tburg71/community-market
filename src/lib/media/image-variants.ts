import sharp from "sharp";

import { mediaDeliveryUrl } from "@/lib/media/object-storage";

export const IMAGE_VARIANT_WIDTHS = {
  thumb: 200,
  card: 600,
  hero: 1200,
} as const;

export type ProcessedImageVariants = {
  thumb: { webp: Buffer; avif: Buffer };
  card: { webp: Buffer; avif: Buffer };
  hero: { webp: Buffer; avif: Buffer };
};

export async function generateImageVariants(
  input: Buffer,
): Promise<ProcessedImageVariants> {
  const pipeline = sharp(input, { failOn: "none" }).rotate();
  const metadata = await pipeline.metadata();
  if (metadata.exif) {
    await sharp(input).rotate().toBuffer();
  }

  const makeVariant = async (width: number) => {
    const base = sharp(input).rotate();
    const resized = await base
      .resize({ width, withoutEnlargement: true })
      .toBuffer();
    const webp = await sharp(resized).webp({ quality: 80 }).toBuffer();
    const avif = await sharp(resized).avif({ quality: 55 }).toBuffer();
    return { webp, avif };
  };

  return {
    thumb: await makeVariant(IMAGE_VARIANT_WIDTHS.thumb),
    card: await makeVariant(IMAGE_VARIANT_WIDTHS.card),
    hero: await makeVariant(IMAGE_VARIANT_WIDTHS.hero),
  };
}

export type ImageVariantUrls = {
  thumb: string;
  card: string;
  hero: string;
  avif: { thumb: string; card: string; hero: string };
};

function normalizeImageVariantUrls(urls: ImageVariantUrls): ImageVariantUrls {
  return {
    thumb: mediaDeliveryUrl(urls.thumb) ?? urls.thumb,
    card: mediaDeliveryUrl(urls.card) ?? urls.card,
    hero: mediaDeliveryUrl(urls.hero) ?? urls.hero,
    avif: {
      thumb: mediaDeliveryUrl(urls.avif.thumb) ?? urls.avif.thumb,
      card: mediaDeliveryUrl(urls.avif.card) ?? urls.avif.card,
      hero: mediaDeliveryUrl(urls.avif.hero) ?? urls.avif.hero,
    },
  };
}

export function parseImageVariantUrls(
  processedUrl: string | null,
): ImageVariantUrls | null {
  if (!processedUrl) return null;
  try {
    const parsed = JSON.parse(processedUrl) as ImageVariantUrls;
    return normalizeImageVariantUrls(parsed);
  } catch {
    return null;
  }
}

export function serializeImageVariantUrls(urls: ImageVariantUrls): string {
  return JSON.stringify(urls);
}