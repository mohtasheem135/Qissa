import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { type RangeKey } from "./translation-stats.types";
import {
  aggregateByLanguage,
  aggregateDailyTrend,
  aggregateKpis,
  aggregateTopStories,
  MAX_ROWS,
  type LanguageReadRow,
  type TopStoryRow,
  type UsageDailyPoint,
  type UsageKpiSummary,
  type ViewRow,
} from "./usage-aggregate";

/**
 * Server-only analytics for READER USAGE, sourced from `story_views` — one row
 * per story open (anonymous, deduped client-side per story/day). The pure
 * aggregation lives in [usage-aggregate.ts](./usage-aggregate.ts) (unit-tested);
 * this module is the Supabase I/O + story-title resolution.
 */

// Re-export the result types so the analytics page imports them from one place.
export type {
  LanguageReadRow,
  TopStoryRow,
  UsageDailyPoint,
  UsageKpiSummary,
} from "./usage-aggregate";

export interface UsageAnalyticsBundle {
  range: RangeKey;
  rangeStart: string | null;
  kpis: UsageKpiSummary;
  dailyTrend: UsageDailyPoint[];
  topStories: TopStoryRow[];
  byLanguage: LanguageReadRow[];
}

function rangeStartIso(range: RangeKey): string | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function fetchUsageAnalytics(range: RangeKey): Promise<UsageAnalyticsBundle> {
  const admin = createAdminClient();
  const rangeStart = rangeStartIso(range);

  const query = admin
    .from("story_views")
    .select("story_id, variant_slug, target_language, session_id, created_at")
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);
  if (rangeStart) query.gte("created_at", rangeStart);

  const { data, error } = await query;
  if (error) throw new Error(`story_views query failed: ${error.message}`);
  const views = (data ?? []) as ViewRow[];

  const topStories = await resolveTitles(admin, aggregateTopStories(views));

  return {
    range,
    rangeStart,
    kpis: aggregateKpis(views),
    dailyTrend: aggregateDailyTrend(views),
    topStories,
    byLanguage: aggregateByLanguage(views),
  };
}

/** Swap the placeholder title (story id) for the real `title_original`. */
async function resolveTitles(
  admin: ReturnType<typeof createAdminClient>,
  rows: TopStoryRow[],
): Promise<TopStoryRow[]> {
  if (rows.length === 0) return rows;
  const ids = rows.map((r) => r.storyId);
  const { data } = await admin.from("stories").select("id, title_original").in("id", ids);
  const titles = new Map((data ?? []).map((s) => [s.id, s.title_original]));
  return rows.map((r) => ({ ...r, title: titles.get(r.storyId) ?? "(deleted story)" }));
}
