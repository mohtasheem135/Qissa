"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BookmarkCard } from "@/components/shared/BookmarkCard";
import type { StoryCardData } from "@/components/shared/StoryCard";
import { createClient } from "@/lib/supabase/client";
import { getBookmarks, subscribeBookmarks } from "@/lib/reader/bookmarks";
import { getVocab, subscribeVocab } from "@/lib/reader/vocab";
import { getHighlights, subscribeHighlights } from "@/lib/reader/highlights";

export default function BookmarksPage() {
  // Snapshots use the store getters — on the server they return the same frozen
  // EMPTY singletons, satisfying useSyncExternalStore's stable-reference contract.
  const bookmarks = useSyncExternalStore(subscribeBookmarks, getBookmarks, getBookmarks);
  const vocab = useSyncExternalStore(subscribeVocab, getVocab, getVocab);
  const highlights = useSyncExternalStore(subscribeHighlights, getHighlights, getHighlights);

  // Stories keyed by id (only published+active ones come back). null = loading.
  const [storiesById, setStoriesById] = useState<Map<string, StoryCardData> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const ids = bookmarks.map((b) => b.storyId);
    if (ids.length === 0) {
      Promise.resolve().then(() => {
        if (!cancelled) setStoriesById(new Map());
      });
      return () => {
        cancelled = true;
      };
    }
    const supabase = createClient();
    supabase
      .from("stories")
      .select(
        `id, title_original, cover_image_url, total_parts,
         variants:story_variants!inner (
           slug, title_translated, estimated_reading_minutes, is_primary,
           language:languages!inner ( name_english, font_family, font_family_reading ),
           tone:tones!inner ( name )
         )`,
      )
      .in("id", ids)
      .eq("status", "published")
      .eq("is_active", true)
      .eq("variants.status", "published")
      .eq("variants.is_active", true)
      .then(({ data }) => {
        if (cancelled) return;
        const map = new Map<string, StoryCardData>();
        for (const row of data ?? []) {
          const variants = row.variants ?? [];
          if (variants.length === 0) continue;
          const variant = variants.find((v) => v.is_primary) ?? variants[0];
          map.set(row.id, {
            id: row.id,
            variant_slug: variant.slug,
            title_original: row.title_original,
            title_translated: variant.title_translated,
            cover_image_url: row.cover_image_url,
            total_parts: row.total_parts,
            estimated_reading_minutes: variant.estimated_reading_minutes,
            language_name_english: variant.language?.name_english ?? "",
            language_font_family: variant.language?.font_family ?? null,
            language_font_family_reading: variant.language?.font_family_reading ?? null,
            tone_name: variant.tone?.name ?? null,
          });
        }
        setStoriesById(map);
      });
    return () => {
      cancelled = true;
    };
  }, [bookmarks]);

  // Bookmarks are newest-first; render each whose story is available.
  const rows =
    storiesById === null
      ? null
      : bookmarks
          .map((b) => ({ bookmark: b, story: storiesById.get(b.storyId) }))
          .filter((r): r is { bookmark: (typeof bookmarks)[number]; story: StoryCardData } =>
            Boolean(r.story),
          );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bookmarks</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Saved on this device. {bookmarks.length} bookmark{bookmarks.length === 1 ? "" : "s"}.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/highlights" className="text-primary text-sm underline underline-offset-4">
            Highlights ({highlights.length})
          </Link>
          <Link href="/my-words" className="text-primary text-sm underline underline-offset-4">
            My words ({vocab.length})
          </Link>
        </div>
      </header>

      {rows === null ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : bookmarks.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          You haven&rsquo;t bookmarked any stories yet. Open a story and tap the bookmark icon in
          the reader to save your place.
        </p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Your bookmarked stories aren&rsquo;t available right now.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map(({ bookmark, story }) => (
            <BookmarkCard key={bookmark.storyId} story={story} bookmark={bookmark} />
          ))}
        </div>
      )}
    </div>
  );
}
