/** Lowercase, trimmed keyword for storage and duplicate checks (§5.1). */
export function normalizeKeywordInput(raw: string): string | null {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized.length > 64) return null;
  return normalized;
}