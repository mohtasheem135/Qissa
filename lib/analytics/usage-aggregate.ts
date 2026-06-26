/**
 * Pure aggregation for reader-usage analytics — no `server-only`, no Supabase,
 * so it runs anywhere and is unit-testable on synthetic rows. The DB I/O +
 * story-title resolution live in [usage-stats.ts](./usage-stats.ts), which
 * imports these and re-exports the types.
 *
 * "Reads" = rows; "readers" = distinct `session_id`.
 */

export const MAX_ROWS = 10_000;
const TOP_STORIES = 12;

/** One `story_views` row, the subset the aggregation needs. */
export interface ViewRow {
  story_id: string;
  variant_slug: string | null;
  target_language: string | null;
  session_id: string;
  created_at: string;
}

export interface UsageKpiSummary {
  totalReads: number;
  uniqueReaders: number;
  storiesRead: number;
  avgReadsPerDay: number;
  truncated: boolean;
}

export interface UsageDailyPoint {
  /** YYYY-MM-DD in UTC. */
  date: string;
  reads: number;
  readers: number;
}

export interface TopStoryRow {
  storyId: string;
  /** `title_original`, resolved later; the aggregation seeds it with the id. */
  title: string;
  reads: number;
  readers: number;
}

export interface LanguageReadRow {
  language: string;
  reads: number;
}

export function aggregateKpis(views: ViewRow[]): UsageKpiSummary {
  const readers = new Set<string>();
  const stories = new Set<string>();
  const days = new Set<string>();
  for (const v of views) {
    readers.add(v.session_id);
    stories.add(v.story_id);
    days.add(v.created_at.slice(0, 10));
  }
  return {
    totalReads: views.length,
    uniqueReaders: readers.size,
    storiesRead: stories.size,
    avgReadsPerDay: days.size === 0 ? 0 : views.length / days.size,
    truncated: views.length === MAX_ROWS,
  };
}

export function aggregateDailyTrend(views: ViewRow[]): UsageDailyPoint[] {
  const buckets = new Map<string, { reads: number; readers: Set<string> }>();
  for (const v of views) {
    const date = v.created_at.slice(0, 10);
    let b = buckets.get(date);
    if (!b) {
      b = { reads: 0, readers: new Set() };
      buckets.set(date, b);
    }
    b.reads += 1;
    b.readers.add(v.session_id);
  }
  const points: UsageDailyPoint[] = [];
  for (const [date, b] of buckets.entries()) {
    points.push({ date, reads: b.reads, readers: b.readers.size });
  }
  points.sort((a, b) => a.date.localeCompare(b.date));
  return points;
}

export function aggregateTopStories(views: ViewRow[]): TopStoryRow[] {
  const buckets = new Map<string, { reads: number; readers: Set<string> }>();
  for (const v of views) {
    let b = buckets.get(v.story_id);
    if (!b) {
      b = { reads: 0, readers: new Set() };
      buckets.set(v.story_id, b);
    }
    b.reads += 1;
    b.readers.add(v.session_id);
  }
  const rows: TopStoryRow[] = [];
  for (const [storyId, b] of buckets.entries()) {
    rows.push({ storyId, title: storyId, reads: b.reads, readers: b.readers.size });
  }
  rows.sort((a, b) => b.reads - a.reads);
  return rows.slice(0, TOP_STORIES);
}

export function aggregateByLanguage(views: ViewRow[]): LanguageReadRow[] {
  const buckets = new Map<string, number>();
  for (const v of views) {
    // The source reader has no target language — bucket it as "original".
    const language = v.target_language ?? "original";
    buckets.set(language, (buckets.get(language) ?? 0) + 1);
  }
  const rows: LanguageReadRow[] = [];
  for (const [language, reads] of buckets.entries()) rows.push({ language, reads });
  rows.sort((a, b) => b.reads - a.reads);
  return rows;
}
