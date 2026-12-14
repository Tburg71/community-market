/**
 * PWA service worker cache policy (keep in sync with public/sw.js).
 */

/** Paths that must never be stored in the Cache API (API, auth, uploads). */
export const NEVER_CACHE_PREFIXES = ["/api/", "/auth/"] as const;

/** Only immutable build assets are safe to cache long-term. */
export const STATIC_ASSET_PREFIX = "/_next/static/";

/** Shell resources precached at install time. */
export const PRECACHE_PATHS = [
  "/offline.html",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
] as const;

export function shouldNeverCache(pathname: string): boolean {
  return NEVER_CACHE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function isStaticBuildAsset(pathname: string): boolean {
  return pathname.startsWith(STATIC_ASSET_PREFIX);
}

export function isPrecachePath(pathname: string): boolean {
  return (PRECACHE_PATHS as readonly string[]).includes(pathname);
}

/**
 * Document navigations while online: return the network response (including 4xx/5xx).
 * Offline shell is only when the browser is offline or the network fetch fails.
 */
export function shouldUseOfflineShellForDocumentNavigate(
  browserOnline: boolean,
  networkFetchFailed: boolean,
): boolean {
  if (!browserOnline) {
    return true;
  }
  return networkFetchFailed;
}