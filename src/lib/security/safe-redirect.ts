/**
 * Allows only same-site relative paths for post-auth redirects (open-redirect defense).
 */
export function safeRelativeRedirectPath(
  raw: string | null | undefined,
  fallback = "/",
): string {
  const value = String(raw ?? "").trim();
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  if (value.includes("://")) return fallback;
  if (value.includes("\\")) return fallback;
  return value;
}