-- =============================================================================
-- Qissa — reader usage tracking (story_views)
-- =============================================================================
-- Anonymous reader-engagement events, powering the "Readership" tab of
-- /admin/analytics. The public reader fires one tiny beacon when a story opens
-- (POST /api/views), deduped client-side per (story, variant) per day so a
-- re-open doesn't inflate counts.
--
-- Like translation_jobs / tts_jobs, this is an event log with NO anon policy:
-- the beacon writes via the service-role route handler, and only the admin
-- analytics (also service-role) reads it. RLS is enabled with no policies, so
-- the anon/auth roles can neither read nor write directly.
-- =============================================================================

set search_path to public, extensions;

create table public.story_views (
  id               uuid primary key default gen_random_uuid(),
  story_id         uuid not null references public.stories(id) on delete cascade,
  -- Denormalized so the analytics aggregation needs no joins for by-language /
  -- by-variant breakdowns. variant_slug is "source" for the original reader.
  variant_slug     text,
  target_language  text,
  part_number      int,
  -- Anonymous client id (localStorage `qissa:sid`) — lets us count distinct
  -- "readers" without any login or PII.
  session_id       text not null,
  created_at       timestamptz not null default now()
);

-- Range scans (last 7/30/90d) order by time; per-story rollups group by story.
create index story_views_created_idx on public.story_views (created_at desc);
create index story_views_story_idx   on public.story_views (story_id);

-- Service-role only: no anon/auth policy (mirrors translation_jobs / tts_jobs).
alter table public.story_views enable row level security;
