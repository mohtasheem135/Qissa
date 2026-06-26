"use client";

import { useEffect } from "react";
import { getSessionId } from "@/lib/reader/session";

interface ReadTrackerProps {
  storyId: string;
  /** "source" for the original-text reader, else the variant slug. */
  variantSlug: string;
  targetLanguage: string | null;
  partNumber: number;
}

/**
 * Fires one anonymous "read" beacon to `POST /api/views` when a story opens,
 * powering the Readership tab of /admin/analytics. Renders nothing.
 *
 * Deduped client-side per (story, variant) per day so re-opening the same story
 * today is a no-op — a "read" means a reader opened it, not every page mount.
 * Best-effort: offline reads (the SW is network-first) simply aren't counted,
 * and any failure is swallowed so it never affects the reading experience.
 */
export function ReadTracker({
  storyId,
  variantSlug,
  targetLanguage,
  partNumber,
}: ReadTrackerProps) {
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const dedupeKey = `qissa:viewed:${storyId}:${variantSlug}`;
    try {
      if (window.localStorage.getItem(dedupeKey) === today) return;
    } catch {
      // localStorage unavailable — fall through; worst case we slightly over-count.
    }

    const sessionId = getSessionId();
    if (!sessionId) return;

    void fetch("/api/views", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ storyId, variantSlug, targetLanguage, partNumber, sessionId }),
      keepalive: true,
    }).catch(() => {
      // best-effort telemetry; ignore network errors
    });

    try {
      window.localStorage.setItem(dedupeKey, today);
    } catch {
      // ignore
    }
  }, [storyId, variantSlug, targetLanguage, partNumber]);

  return null;
}
