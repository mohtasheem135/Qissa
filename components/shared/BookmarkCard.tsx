"use client";

import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { RemoveBookmarkDialog } from "@/components/shared/RemoveBookmarkDialog";
import type { StoryCardData } from "@/components/shared/StoryCard";
import { bookmarkPercent, type StoryBookmark } from "@/lib/reader/bookmarks";
import { thumbnailUrl } from "@/lib/imagekit/url";
import { languageFontStyle } from "@/lib/i18n/fonts";
import { toTitleCase } from "@/lib/utils/title-case";

interface BookmarkCardProps {
  story: StoryCardData;
  bookmark: StoryBookmark;
}

/**
 * A row on the Bookmarks page: cover + title + "Part N of T · X% read" with a
 * progress bar, a Resume link to the saved part, and a Remove action that
 * opens a confirmation modal.
 */
export function BookmarkCard({ story, bookmark }: BookmarkCardProps) {
  const cover = thumbnailUrl(story.cover_image_url);
  const percent = bookmarkPercent(bookmark);
  const totalParts = bookmark.totalParts || story.total_parts;
  const titleFontStyle = languageFontStyle(
    {
      font_family: story.language_font_family,
      font_family_reading: story.language_font_family_reading,
    },
    "reading",
  );
  const title = toTitleCase(story.title_translated ?? story.title_original);
  const resumeHref = `/s/${story.id}/${bookmark.variantSlug}/p/${bookmark.partNumber}`;

  return (
    <div className="bg-card flex gap-3 rounded-lg border p-3">
      <Link
        href={resumeHref}
        aria-label={`Resume ${title}`}
        className="bg-muted/40 relative aspect-[3/2] w-24 shrink-0 overflow-hidden rounded border sm:w-28"
      >
        {cover ? (
          <Image src={cover} alt="" fill sizes="112px" className="object-cover" unoptimized />
        ) : (
          <span className="text-muted-foreground flex h-full items-center justify-center text-[10px]">
            no cover
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link href={resumeHref} className="min-w-0">
          <h3
            className="text-foreground line-clamp-2 text-sm leading-snug font-medium"
            style={titleFontStyle}
          >
            {title}
          </h3>
        </Link>

        <p className="text-muted-foreground text-xs">
          {story.language_name_english}
          {totalParts > 0 ? (
            <>
              {" · "}
              Part {bookmark.partNumber} of {totalParts}
            </>
          ) : null}
        </p>

        <div className="space-y-1">
          <div
            className="bg-muted h-1.5 w-full overflow-hidden rounded-full"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="bg-brand h-full rounded-full" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-muted-foreground text-xs tabular-nums">{percent}% read</p>
        </div>

        <div className="mt-auto flex items-center gap-2 pt-1">
          <Button asChild size="sm" className="h-8">
            <Link href={resumeHref}>Resume</Link>
          </Button>
          <RemoveBookmarkDialog storyId={story.id} storyTitle={title} />
        </div>
      </div>
    </div>
  );
}
