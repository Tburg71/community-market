const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MIN = 3;
const SLUG_MAX = 80;

export function suggestSlugFromDisplayName(displayName: string): string {
  const base = displayName
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, SLUG_MAX);

  if (base.length >= SLUG_MIN) {
    return base;
  }
  return `producer-${base || "store"}`.slice(0, SLUG_MAX);
}

export function validateProducerSlug(slug: string): string | null {
  const trimmed = slug.trim().toLowerCase();
  if (trimmed.length < SLUG_MIN || trimmed.length > SLUG_MAX) {
    return `Slug must be ${SLUG_MIN}–${SLUG_MAX} characters`;
  }
  if (!SLUG_PATTERN.test(trimmed)) {
    return "Slug must use lowercase letters, numbers, and hyphens only";
  }
  return null;
}

export function normalizeProducerSlug(slug: string): string {
  return slug.trim().toLowerCase();
}