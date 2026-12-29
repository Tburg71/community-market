/**
 * Whether the app should register the PWA service worker in this environment.
 * Production always registers; local development registers so offline shell can be
 * verified with `npm run dev` on localhost (static caching is relaxed in public/sw.js).
 */
export function shouldRegisterServiceWorker(nodeEnv: string | undefined): boolean {
  if (nodeEnv === "test") {
    return false;
  }
  if (nodeEnv === "production") {
    return true;
  }
  if (nodeEnv === "development") {
    if (typeof window === "undefined") {
      return false;
    }
    const host = window.location.hostname;
    return host === "localhost" || host === "127.0.0.1";
  }
  return false;
}