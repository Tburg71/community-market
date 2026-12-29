import { getR2PublicBaseUrl } from "@/lib/media/storage-config";

export function objectKeyToDeliveryPath(objectKey: string): string {
  const encoded = objectKey
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `/api/media/files/${encoded}`;
}

export function extractObjectKeyFromPublicUrl(url: string): string | null {
  if (url.startsWith("/api/media/files/")) {
    return decodeURIComponent(url.replace(/^\/api\/media\/files\//, ""));
  }
  if (url.includes(".r2.cloudflarestorage.com/")) {
    try {
      const parsed = new URL(url);
      const key = parsed.pathname.replace(/^\//, "");
      return key.length > 0 ? key : null;
    } catch {
      return null;
    }
  }
  const base = getR2PublicBaseUrl();
  if (url.startsWith(`${base}/`)) {
    return url.slice(base.length + 1);
  }
  return null;
}

/** Rewrites legacy public R2 URLs to the app media proxy (T10.3). */
export function mediaDeliveryUrl(
  storedUrl: string | null | undefined,
): string | null {
  if (!storedUrl) return null;
  if (storedUrl.startsWith("/api/media/files/")) {
    return storedUrl;
  }
  const key = extractObjectKeyFromPublicUrl(storedUrl);
  if (!key) return storedUrl;
  return objectKeyToDeliveryPath(key);
}