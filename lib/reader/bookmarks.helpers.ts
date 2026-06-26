/**
 * Pure bookmark helpers — no DOM/localStorage, so they're unit-testable and
 * safe to import anywhere. The stateful store lives in [bookmarks.ts](./bookmarks.ts).
 *
 * A bookmark is ONE saved reading position per story (which variant + part),
 * with the total parts denormalized so cards can show "% read" without a fetch.
 */

export interface StoryBookmark {
  storyId: string;
  /** Which variant was being read ("source" for the original reader). */
  variantSlug: string;
  /** The part the bookmark was placed on. */
  partNumber: number;
  /** Total parts at bookmark time — denormalized for instant "% read". */
  totalParts: number;
  /** ISO timestamp; the bookmarks list is kept newest-first. */
  savedAt: string;
}

/** "% read" = part ÷ total, rounded and clamped to 0–100 (last part = 100%). */
export function bookmarkPercent(b: Pick<StoryBookmark, "partNumber" | "totalParts">): number {
  if (!Number.isFinite(b.totalParts) || b.totalParts <= 0) return 0;
  const pct = Math.round((b.partNumber / b.totalParts) * 100);
  return Math.max(0, Math.min(100, pct));
}

/**
 * Upsert by storyId — replaces any existing bookmark for the same story and
 * puts it at the front (newest-first). This is what makes re-bookmarking a
 * story at a later part REPLACE the previous one.
 */
export function upsertBookmark(
  list: ReadonlyArray<StoryBookmark>,
  next: StoryBookmark,
): StoryBookmark[] {
  return [next, ...list.filter((b) => b.storyId !== next.storyId)];
}

/**
 * Validate one parsed JSON entry. Returns null for anything malformed — which
 * silently discards the legacy `qissa:bookmarks` shape (a bare string[] of
 * story IDs), so the old favorite-toggle data evaporates with no migration.
 */
export function parseBookmarkEntry(value: unknown): StoryBookmark | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.storyId !== "string" ||
    typeof v.variantSlug !== "string" ||
    typeof v.partNumber !== "number" ||
    typeof v.totalParts !== "number" ||
    typeof v.savedAt !== "string"
  ) {
    return null;
  }
  return {
    storyId: v.storyId,
    variantSlug: v.variantSlug,
    partNumber: v.partNumber,
    totalParts: v.totalParts,
    savedAt: v.savedAt,
  };
}
