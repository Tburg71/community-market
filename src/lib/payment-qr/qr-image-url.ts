import { parseImageVariantUrls } from "@/lib/media/image-variants";

export function primaryQrImageUrl(
  processedUrl: string | null,
  sourceUrl: string,
): string {
  const urls = parseImageVariantUrls(processedUrl);
  return urls?.hero ?? urls?.card ?? sourceUrl;
}