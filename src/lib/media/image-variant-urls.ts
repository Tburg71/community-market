import { mediaDeliveryUrl } from "@/lib/media/media-delivery-url";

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

export function resolveReadyImageUrl(
  upload:
    | { processedUrl: string | null; sourceUrl: string | null }
    | null
    | undefined,
  variant: "thumb" | "card" | "hero" = "thumb",
): string | null {
  if (!upload) return null;
  const urls = parseImageVariantUrls(upload.processedUrl);
  if (urls) return urls[variant];
  return mediaDeliveryUrl(upload.sourceUrl) ?? upload.sourceUrl ?? null;
}