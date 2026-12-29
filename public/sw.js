/* global self, caches, fetch */
/**
 * Community Market PWA service worker.
 * Cache policy mirrors src/lib/pwa/cache-policy.ts — update both together.
 */
const SHELL_CACHE = "community-market-shell-v1";
const STATIC_CACHE = "community-market-static-v1";

const NEVER_CACHE_PREFIXES = ["/api/", "/auth/"];
const STATIC_ASSET_PREFIX = "/_next/static/";

const PRECACHE_PATHS = [
  "/offline.html",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

function shouldNeverCache(pathname) {
  return NEVER_CACHE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isStaticBuildAsset(pathname) {
  return pathname.startsWith(STATIC_ASSET_PREFIX);
}

/** Avoid stale webpack chunks when verifying PWA on localhost in `next dev`. */
function isLocalDevHost() {
  const host = self.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

function isDocumentRequest(request) {
  return request.mode === "navigate" || request.destination === "document";
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE_PATHS)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== STATIC_CACHE)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (shouldNeverCache(url.pathname)) {
    return;
  }

  if (isStaticBuildAsset(url.pathname)) {
    if (isLocalDevHost()) {
      event.respondWith(fetch(request));
    } else {
      event.respondWith(cacheFirstStatic(request));
    }
    return;
  }

  if (isDocumentRequest(request)) {
    event.respondWith(networkNavigateWithOfflineFallback(request));
    return;
  }

  if (PRECACHE_PATHS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached ?? fetch(request)),
    );
  }
});

/**
 * @param {Request} request
 */
async function offlineShellResponse() {
  const cached = await caches.match("/offline.html");
  return cached ?? Response.error();
}

/**
 * Wi‑Fi off still reaches localhost in dev, so fetch can succeed while SSR fails
 * against the remote DB. When the browser is offline, serve the shell without hitting the app server.
 */
/** Mirrors src/lib/pwa/cache-policy.ts — update both together. */
function shouldUseOfflineShellForDocumentNavigate(
  browserOnline,
  networkFetchFailed,
) {
  if (!browserOnline) {
    return true;
  }
  return networkFetchFailed;
}

async function networkNavigateWithOfflineFallback(request) {
  const browserOnline = self.navigator.onLine;
  if (shouldUseOfflineShellForDocumentNavigate(browserOnline, false)) {
    return offlineShellResponse();
  }
  try {
    const response = await fetch(request);
    return response;
  } catch {
    if (shouldUseOfflineShellForDocumentNavigate(browserOnline, true)) {
      return offlineShellResponse();
    }
    return Response.error();
  }
}

/**
 * @param {Request} request
 */
async function cacheFirstStatic(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
}