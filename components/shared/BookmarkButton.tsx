"use client";

import { useSyncExternalStore } from "react";
import { BookmarkIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getBookmarks,
  removeBookmark,
  setBookmark,
  subscribeBookmarks,
} from "@/lib/reader/bookmarks";
import { cn } from "@/lib/utils/cn";

interface BookmarkButtonProps {
  storyId: string;
  /** Current reader position — the bookmark captures this when you save. */
  variantSlug: string;
  partNumber: number;
  totalParts: number;
  className?: string;
  /** Render a text label next to the icon (story header). */
  withLabel?: boolean;
}

/**
 * Position-aware bookmark control for the reader. One bookmark per story:
 *   - no bookmark        → tap saves the current part
 *   - bookmark elsewhere → tap MOVES it here (replaces the old position)
 *   - standing on it     → tap REMOVES it immediately (permanent, no modal)
 *
 * The icon is filled only when you're standing on your bookmark, so "tap the
 * filled icon to remove, tap the outline to save here" reads naturally. Backed
 * by localStorage; re-renders across tabs (see lib/reader/bookmarks.ts).
 */
export function BookmarkButton({
  storyId,
  variantSlug,
  partNumber,
  totalParts,
  className,
  withLabel = false,
}: BookmarkButtonProps) {
  const bookmarks = useSyncExternalStore(subscribeBookmarks, getBookmarks, getBookmarks);
  const bookmark = bookmarks.find((b) => b.storyId === storyId) ?? null;
  const here =
    bookmark != null && bookmark.partNumber === partNumber && bookmark.variantSlug === variantSlug;

  function handleClick() {
    if (here) {
      removeBookmark(storyId);
      toast.success("Bookmark removed.");
      return;
    }
    setBookmark({ storyId, variantSlug, partNumber, totalParts });
    toast.success(bookmark ? `Bookmark moved to part ${partNumber}.` : `Bookmarked part ${partNumber}.`);
  }

  const label = here
    ? "Remove bookmark"
    : bookmark
      ? `Move bookmark here (currently part ${bookmark.partNumber})`
      : "Bookmark this part";

  return (
    <Button
      type="button"
      variant={here ? "default" : "outline"}
      size={withLabel ? "sm" : "icon"}
      onClick={handleClick}
      aria-pressed={here}
      aria-label={label}
      title={label}
      className={cn(className)}
    >
      <BookmarkIcon className={cn("size-[18px]", here && "fill-current")} aria-hidden />
      {withLabel ? (
        <span className="ml-2">{here ? "Bookmarked" : bookmark ? "Move here" : "Bookmark"}</span>
      ) : null}
    </Button>
  );
}
