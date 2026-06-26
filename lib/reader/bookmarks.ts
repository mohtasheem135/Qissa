/**
 * Bookmark storage — ONE saved reading position per story, in localStorage.
 * Phase 1 has no reader accounts, so this is per-device. The key
 * (`qissa:bookmarks`) is namespaced so a Phase-2 migration can upload the
 * local list on first sign-in into a `bookmarks` table keyed by auth.uid.
 *
 * Re-bookmarking a story at a different part REPLACES its bookmark (upsert by
 * storyId) — see [bookmarks.helpers.ts](./bookmarks.helpers.ts) for the pure
 * logic + "% read".
 *
 * IMPORTANT: getBookmarks() returns a CACHED reference until the underlying
 * localStorage string changes — required by useSyncExternalStore, else React
 * loops with "The result of getSnapshot should be cached".
 */

import {
  parseBookmarkEntry,
  upsertBookmark,
  type StoryBookmark,
} from "./bookmarks.helpers";

export { bookmarkPercent } from "./bookmarks.helpers";
export type { StoryBookmark } from "./bookmarks.helpers";

const STORAGE_KEY = "qissa:bookmarks";
const EMPTY: ReadonlyArray<StoryBookmark> = Object.freeze([]);

// `undefined` distinguishes "never read" from "read and got null".
let cachedRaw: string | null | undefined = undefined;
let cachedSnapshot: ReadonlyArray<StoryBookmark> = EMPTY;

function parseRaw(raw: string | null): ReadonlyArray<StoryBookmark> {
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return EMPTY;
    const items: StoryBookmark[] = [];
    for (const entry of parsed) {
      const bookmark = parseBookmarkEntry(entry);
      if (bookmark) items.push(bookmark);
    }
    return items.length === 0 ? EMPTY : Object.freeze(items);
  } catch {
    return EMPTY;
  }
}

function readRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Browser-safe getter. Returns the SAME array reference until the underlying
 * localStorage value changes. SSR returns the frozen EMPTY singleton.
 */
export function getBookmarks(): ReadonlyArray<StoryBookmark> {
  if (typeof window === "undefined") return EMPTY;
  const raw = readRaw();
  if (raw === cachedRaw) return cachedSnapshot;
  cachedRaw = raw;
  cachedSnapshot = parseRaw(raw);
  return cachedSnapshot;
}

export function getBookmark(storyId: string): StoryBookmark | null {
  return getBookmarks().find((b) => b.storyId === storyId) ?? null;
}

function writeBookmarks(next: ReadonlyArray<StoryBookmark>): void {
  if (typeof window === "undefined") return;
  try {
    const json = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, json);
    cachedRaw = json;
    cachedSnapshot = next.length === 0 ? EMPTY : Object.freeze([...next]);
  } catch {
    return;
  }
  emitChange();
}

export interface SetBookmarkInput {
  storyId: string;
  variantSlug: string;
  partNumber: number;
  totalParts: number;
}

/** Add or move the story's bookmark to this position (replaces the old one). */
export function setBookmark(input: SetBookmarkInput): StoryBookmark {
  const bookmark: StoryBookmark = {
    storyId: input.storyId,
    variantSlug: input.variantSlug,
    partNumber: input.partNumber,
    totalParts: input.totalParts,
    savedAt: new Date().toISOString(),
  };
  writeBookmarks(upsertBookmark(getBookmarks(), bookmark));
  return bookmark;
}

export function removeBookmark(storyId: string): void {
  const current = getBookmarks();
  if (!current.some((b) => b.storyId === storyId)) return;
  writeBookmarks(current.filter((b) => b.storyId !== storyId));
}

/**
 * Light cross-tab change signal. Components that subscribe via
 * `subscribeBookmarks` re-render when any tab mutates a bookmark. Built on the
 * standard `storage` event plus a same-tab CustomEvent.
 */
const SAME_TAB_EVENT = "qissa:bookmarks-changed";

function emitChange(): void {
  window.dispatchEvent(new CustomEvent(SAME_TAB_EVENT));
}

export function subscribeBookmarks(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedRaw = undefined; // invalidate so the next getBookmarks() re-reads
      listener();
    }
  };
  const onSameTab = () => listener(); // writeBookmarks() already refreshed the cache
  window.addEventListener("storage", onStorage);
  window.addEventListener(SAME_TAB_EVENT, onSameTab);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SAME_TAB_EVENT, onSameTab);
  };
}
