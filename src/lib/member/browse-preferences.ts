import { z } from "zod";

export const BROWSE_GROUPING_FILTERS = ["all", "food", "livestock"] as const;
export type BrowseGroupingFilter = (typeof BROWSE_GROUPING_FILTERS)[number];

export const BROWSE_SORT_OPTIONS = [
  "soonest_pickup",
  "newest",
  "price_low",
  "price_high",
  "most_ordered",
] as const;
export type BrowseSortOption = (typeof BROWSE_SORT_OPTIONS)[number];

export const DEFAULT_BROWSE_GROUPING: BrowseGroupingFilter = "food";
export const DEFAULT_BROWSE_SORT: BrowseSortOption = "soonest_pickup";

export function resolveBrowseGroupingFilter(
  stored: string | null | undefined,
): BrowseGroupingFilter {
  if (
    stored &&
    (BROWSE_GROUPING_FILTERS as readonly string[]).includes(stored)
  ) {
    return stored as BrowseGroupingFilter;
  }
  return DEFAULT_BROWSE_GROUPING;
}

export function resolveBrowseSortOption(
  stored: string | null | undefined,
): BrowseSortOption {
  if (stored && (BROWSE_SORT_OPTIONS as readonly string[]).includes(stored)) {
    return stored as BrowseSortOption;
  }
  return DEFAULT_BROWSE_SORT;
}

export const browsePreferencesPatchSchema = z.object({
  browseGroupingFilter: z.enum(BROWSE_GROUPING_FILTERS).optional(),
  browseSortOption: z.enum(BROWSE_SORT_OPTIONS).optional(),
});

export type BrowsePreferencesPatch = z.infer<typeof browsePreferencesPatchSchema>;

export function parseBrowsePreferencesPatch(data: unknown) {
  const parsed = browsePreferencesPatchSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}