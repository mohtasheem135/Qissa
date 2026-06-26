"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BookmarkIcon } from "lucide-react";
import { bookmarkPercent, getBookmarks, subscribeBookmarks } from "@/lib/reader/bookmarks";

/**
 * Read-only bookmark status for the story landing page. Bookmarks are created
 * in the reader (where there's a current part), so the landing page only
 * SHOWS the saved place: when this story is bookmarked, a pill linking to the
 * saved part with "% read"; otherwise nothing.
 */
export function BookmarkStatusChip({ storyId }: { storyId: string }) {
  const bookmarks = useSyncExternalStore(subscribeBookmarks, getBookmarks, getBookmarks);
  const bookmark = bookmarks.find((b) => b.storyId === storyId) ?? null;
  if (!bookmark) return null;

  const percent = bookmarkPercent(bookmark);
  return (
    <Link
      href={`/s/${storyId}/${bookmark.variantSlug}/p/${bookmark.partNumber}`}
      title={`Resume at part ${bookmark.partNumber}`}
      className="border-brand/40 bg-brand/10 text-foreground hover:bg-brand/20 inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition-colors"
    >
      <BookmarkIcon className="size-4 fill-current" aria-hidden />
      Bookmarked · {percent}% read
    </Link>
  );
}
