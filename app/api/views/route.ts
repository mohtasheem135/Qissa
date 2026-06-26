import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, rateLimit } from "@/lib/requests/rate-limit";

/**
 * POST /api/views
 *
 * Anonymous reader-engagement beacon. The public reader ([ReadTracker]) fires
 * this once when a story opens (deduped client-side per story/day). We write
 * via service-role because `story_views` has no anon insert policy — and that
 * keeps the validation + rate-limit centralized here.
 *
 * Best-effort telemetry: a bad story_id or any write error returns a quiet 200
 * so it never surfaces to the reader. Body:
 *   { storyId: uuid, sessionId: string, variantSlug?, targetLanguage?, partNumber? }
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request): Promise<Response> {
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const storyId = typeof body.storyId === "string" ? body.storyId : "";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.slice(0, 64) : "";
  if (!UUID_RE.test(storyId) || sessionId.length === 0) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Burst guard only — the client already dedupes one read per story per day,
  // so a real reader sends very few of these. This just caps abusive spraying.
  const ip = clientIp(request);
  const limit = rateLimit(`views:${ip}`, { max: 120, windowMs: 60 * 1000 });
  if (!limit.ok) return NextResponse.json({ ok: false }, { status: 429 });

  const variantSlug = typeof body.variantSlug === "string" ? body.variantSlug.slice(0, 120) : null;
  const targetLanguage =
    typeof body.targetLanguage === "string" ? body.targetLanguage.slice(0, 16) : null;
  const partNumber = Number.isInteger(body.partNumber) ? (body.partNumber as number) : null;

  const admin = createAdminClient();
  const { error } = await admin.from("story_views").insert({
    story_id: storyId,
    variant_slug: variantSlug,
    target_language: targetLanguage,
    part_number: partNumber,
    session_id: sessionId,
  });
  // FK violation (bogus story_id) or any write error is non-fatal — swallow it.
  if (error) return NextResponse.json({ ok: false }, { status: 200 });
  return NextResponse.json({ ok: true });
}
