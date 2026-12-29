/**
 * Whether the browser reports no network (Wi‑Fi off, airplane mode, DevTools offline).
 */
export function isBrowserOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

const CONNECTIVITY_ERROR_PATTERNS = [
  /can't reach database server/i,
  /prismaclientknownrequesterror/i,
  /econnrefused/i,
  /enotfound/i,
  /network request failed/i,
  /failed to fetch/i,
] as const;

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name} ${error.message}`;
  }
  return String(error);
}

export function isConnectivityError(error: unknown): boolean {
  const message = errorMessage(error);
  return CONNECTIVITY_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

/**
 * Show the T10.2 offline shell when the browser is offline (any SSR/RSC failure,
 * including Prisma "can't reach database" while localhost still responds).
 */
export function shouldShowOfflineShell(): boolean {
  return isBrowserOffline();
}