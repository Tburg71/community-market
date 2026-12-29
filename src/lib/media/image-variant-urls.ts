export type ImageVariantUrls = {
  thumb: string;
  card: string;
  hero: string;
  avif: { thumb: string; card: string; hero: string };
};

export function parseImageVariantUrls(
  processedUrl: string | null,
): ImageVariantUrls | null {
  if (!processedUrl) return null;
  try {
    return JSON.parse(processedUrl) as ImageVariantUrls;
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
  return upload.sourceUrl ?? null;
}