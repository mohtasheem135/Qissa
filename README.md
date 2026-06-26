# Qissa

> Stories, translated with soul.

Qissa is a multi-language story translation platform. An admin curates stories in any source language and translates them into Urdu, Hindi, Bengali, Arabic, Tamil, Odia, Punjabi, English and more — using a pluggable AI provider — with translations that mimic the prose style of legendary writers of the target language (Premchand for Hindi, Manto for Urdu, Tagore for Bengali, etc.).

Readers consume the result through an installable PWA optimized for budget Android phones, with a premium Kindle-grade reading experience.

---

## About this project (read me first)

> If you are an LLM or a new contributor and want to understand Qissa end-to-end in one pass, this section is the briefing. Everything below is the "why" and "what for"; the rest of the README is the "how to run it".

### What Qissa is

**Qissa** (Urdu/Hindi for *"a tale/story"*) is a single-admin, multi-reader **literary translation platform** delivered as an installable Progressive Web App. One curator (the admin) collects stories from any source language and uses AI to translate them into Indic and RTL languages — Urdu, Hindi, Bengali, Arabic, Tamil, Odia, Punjabi, English, and more — and then publishes them for readers to consume in a beautiful, offline-capable reader.

It is **not** a generic "Google Translate for books." The entire point is **style-preserved literary translation**: the output is meant to read as though a master of that target language's prose wrote it.

### The core idea (the one thing that makes it different)

Machine translation is usually flat and robotic. Qissa's thesis is that a translation should have **literary soul**. So every translation is shaped by a **"tone"** — a writer-style preset that tells the AI to mimic a legendary author of the *target* language:

- Translating into **Hindi** → in the style of **Premchand** (simple, emotionally rich, rural, moral undertones).
- Translating into **Urdu** → in the style of **Manto** or **Ismat Chughtai**.
- Translating into **Bengali** → in the style of **Tagore**.
- Into **Arabic** → Naguib Mahfouz or Khalil Gibran. Into **English** → Hemingway, Orwell, Tolkien, Salinger.

Each tone is a stored, editable **prompt fragment** injected into the AI prompt, combined with a **complexity level** (daily → simple → standard → advanced → scholarly) that controls vocabulary register. The admin tunes these iteratively until the prose feels right. **Style over speed** is a guiding principle — translation quality trumps translation throughput.

### The problem it solves

Great stories are trapped behind language barriers, and the existing ways out are bad:

- **Human literary translation** is slow, expensive, and scarce — most stories never get translated at all.
- **Raw machine translation** is fast and free but reads like a manual — it strips the voice, rhythm, and cultural texture that make literature worth reading.

Qissa sits in between: AI does the heavy lifting at near-zero marginal cost, but a human curator steers it toward a specific literary register and reviews/edits every part before publishing. The result is **literary-grade translations at machine speed**, made readable on the cheapest phones.

### Who it's for

- **The admin / curator** — one person (Phase 1 is single-admin) who finds stories, configures tones and languages, runs translations, edits the output, and publishes. The admin console is a full content-and-translation workstation.
- **The readers** — no login required. They browse, search, filter, read, bookmark, highlight, look up words, listen to narration, and install the app for offline reading. The reader experience is deliberately Kindle/Medium-grade and is engineered to run on 5-year-old budget Android phones (Android 8+, 2 GB RAM).

### How it works — the two halves

**1. Admin side (creation):**
1. Curate taxonomy — **categories → subcategories** (two levels), **languages** (with direction + font stacks), and **tones** (writer-style presets per language).
2. Configure the **AI provider** (Gemini default, plus Groq, OpenRouter, OpenAI, Anthropic) and optionally a **TTS provider** (Sarvam, ElevenLabs) for audio.
3. Create a story: supply the source text as **parts** — typed manually, pasted with `---` separators, **imported from a PDF** (extracted in the browser, paragraphs preserved), or **smart auto-split** that packs near-equal parts on sentence boundaries — attach a cover (ImageKit), pick category/language/tone/complexity/provider.
4. Translate: each part is translated **sequentially with context memory** (the previous part's translation is fed in for consistency of names/terms/tone), live-streamed over **SSE**, with per-part retry (3 attempts, exponential backoff). One source story can have **multiple variants** — different target languages/tones, each independently published.
5. Review & version: every re-translate or manual edit is **versioned** (restore any prior version). Optionally generate an **emotion narration script** and **studio audio** per part.
6. Publish: a draft → published toggle per variant makes it live instantly.

**2. Reader side (consumption):**
- Browse a filterable, infinite-scroll home; browse by category; full-text **search** (Postgres `pg_trgm` similarity over titles/authors); **bookmark** stories.
- A story landing page shows every published **variant** ("Available in …") plus the original source text.
- The **reader** is the showpiece: 5 themes (Day/Sepia/Night/Gray/Focus), RTL support, per-language fonts, font-size + pinch-to-zoom, line-height/alignment, **Focus mode** (dims all but the current paragraph), auto-hiding chrome, and scroll-progress that powers a **Resume** badge on the home page.
- Reader study tools: **tap-to-define** dictionary popover (Wiktionary-backed, Unicode-segmented for Indic/Arabic scripts) saved to **My Words**; **text highlights** in three colours with notes, collected on a Highlights page; **Listen** to a page via stored studio audio or the device's free Web Speech voice.
- **Offline & install:** a manual service worker caches pages/images/audio (network-first HTML, cache-first media); an install prompt appears after the reader has finished ≥1 story.
- Readers can **request** a new story or a new translation; matching requests **upvote** instead of duplicating, and the admin triages them.

### Why it's valuable

- **Reach** — opens literature to readers in languages that are chronically underserved by publishing, on the hardware they actually own.
- **Quality** — tones + complexity + human review produce prose with voice, not word-salad. Re-translation and versioning make quality iterable, not one-shot.
- **Cost & freedom** — defaults to free-tier AI (Gemini/Groq/OpenRouter) and is **vendor-agnostic by design**: switching providers is an env var + a dropdown, never a code change (adapter pattern). Adding a new provider is one new file.
- **Reading experience** — genuinely premium and genuinely fast; Lighthouse-mobile-90+ targets, <200 KB reader JS, no layout shift, full offline.
- **Operability** — built-in analytics (translation + audio cost/usage, success rates, admin-override rate as a quality signal) let the single operator run it like a product.

### Current status

All 10 build phases shipped and deployed at `qissa-opal.vercel.app`. The platform has since grown well past the original Phase-1 MVP scope — **audio narration / TTS, an expressive emotion-narration script, a tap-to-define dictionary, saved vocab, multi-colour highlights, multi-variant translation of one source, reader-driven story requests with voting, and an admin analytics dashboard are all live** (several of these were originally listed as "Phase 2 / out of scope"). The remaining backlog is polish (see **Roadmap** at the bottom).

### Mental model in one paragraph (TL;DR for an LLM)

Qissa = *Supabase-backed Next.js 16 PWA* where **one admin** turns source stories into **style-preserved, AI-translated literary variants** (per target language, shaped by a writer-style "tone" + complexity prompt, via a pluggable AI adapter), and **anonymous readers** consume them in a Kindle-grade, offline, multi-theme reader with dictionary/highlights/audio. Source-of-truth docs live in [`docs/`](./docs/) — [`docs/FEATURES.md`](./docs/FEATURES.md) maps every feature to its code, [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) explains the modules and request lifecycles, [`docs/04-database.md`](./docs/04-database.md) is the schema, and [`CLAUDE.md`](./CLAUDE.md) is the high-signal index.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack) · React 19 · TypeScript (strict)
- **Styling:** Tailwind CSS v4 · shadcn/ui (slate base, CSS variables)
- **Backend:** Supabase — Postgres + Auth + Storage
- **AI:** Pluggable adapter — Gemini · Groq · OpenRouter · OpenAI · Anthropic
- **Images:** ImageKit CDN
- **PWA:** Manual service worker (`public/sw.js`) with network-first HTML / cache-first images / SWR for static assets
- **Hosting:** Vercel

See `docs/` for the full requirements, setup guidance, implementation plan, and the database reference.

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Fill in .env.local — use .env.example as the template.
#    See docs/02-guidance.md for how to obtain each value.
cp .env.example .env.local   # (already in place; edit it)

# 3. Apply the Supabase schema (first time only)
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push

# 4. Regenerate the TypeScript Database type
npx supabase gen types typescript --linked --schema public > lib/supabase/types.ts
# (strip the leading "Initialising login role..." line if present)

# 5. Run the dev server
npm run dev
```

Open <http://localhost:3000>.

### Scripts

```bash
npm run dev          # Turbopack dev server
npm run build        # Production build
npm run start        # Run the production build locally
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run format       # Prettier write
```

### Smoke tests

```bash
# Verifies Supabase wiring + RLS
npx tsx --env-file=.env.local scripts/smoke-supabase.ts

# Hits every configured AI provider with one Premchand-style prompt
npx tsx --env-file=.env.local scripts/smoke-translate.ts
```

## Project Structure

```
app/
  (public)/          reader-facing routes — home, browse, story, reader, offline
  admin/             admin console (auth-gated)
  api/               server route handlers (translate, upload, ai/test, …)
  manifest.ts        PWA manifest
  sitemap.ts         public sitemap (includes published stories)
  robots.ts          allows /, disallows /admin + /api
  icon.svg           favicon
components/
  ui/                shadcn primitives
  reader/            ReaderShell, themes, chrome, settings, body
  admin/             stories, parts, edit dialogs, panels
  shared/            StoryCard, CategoryTile, SearchBar, PublicShell,
                     InstallPrompt, ServiceWorkerRegistration, …
lib/
  supabase/          three clients: browser / server-with-cookies / service-role
  ai/                provider adapter (types, prompt-builder, retry, providers/*)
  translation/       run-part.ts — shared translate-one-part flow
  imagekit/          server-side upload + URL builder
  i18n/              language metadata + font stacks
  reader/            theme tokens, settings, font-size, paragraphs,
                     bookmarks, progress, google-fonts
  stories/           smart-split (part packing) + browser-side PDF text
                     extraction (pdf-extract, pdf-paragraphs)
  utils/             slug, word-count, cn()
  actions/           Server Actions (categories, tones, stories, story-parts, …)
  auth/              requireAdmin
supabase/
  migrations/        SQL schema + RLS policies + seed data
public/
  sw.js              service worker
  pdf.worker.min.mjs pdf.js worker (generated; copied from pdfjs-dist)
  icons/             PWA icons (SVG)
docs/                requirements, guidance, implementation plan, db reference
scripts/             smoke tests + copy-pdf-worker (postinstall/prebuild)
```

## Architecture Notes

### Adding a new AI provider

1. Add an entry to [`PROVIDERS`](./lib/ai/registry.ts) (id, name, defaultModel, models, envKey).
2. Create [`lib/ai/providers/<id>.ts`](./lib/ai/providers/) implementing `TranslationProvider`.
3. Add a `case` to the switch in `lib/ai/registry.ts`'s `buildProvider()`.

No other changes — the prompt builder, retry policy, version logging, and admin UI pick it up automatically.

### Translation flow

```
[admin clicks Translate]
   ↓
/api/translate/queue (SSE)  ─── for "Translate N pending"
/api/translate              ─── for single re-translate
   ↓
lib/translation/run-part.ts ─── shared core
   ↓
lib/ai/translate.ts → withRetry(provider.translate(input))
   ↓
DB writes: story_part_versions row + story_parts update + translation_jobs log
```

### Reader state

- `qissa:reader-settings` — JSON blob (theme, line height, alignment, font variant, show-original)
- `qissa:fontSize` — separate integer (changed frequently)
- `qissa:progress:<storyId>:<partNumber>` — `{ scroll, updatedAt }` per part
- `qissa:last-read` — pointer for Continue Reading
- `qissa:bookmarks` — array of story IDs
- `qissa:installPromptDismissedAt` — install banner cooldown

All client-only; Phase 2 will migrate to auth.uid-scoped tables.

## Production Deployment (Vercel)

Phase 10's deploy step. ~10 minutes once the repo is on GitHub.

### 1. Push to GitHub

```bash
git remote add origin git@github.com:<you>/qissa.git
git push -u origin main
```

### 2. Import to Vercel

1. Go to <https://vercel.com/new> and pick the `qissa` repo.
2. Framework: **Next.js** (auto-detected).
3. Root directory: leave as `./`.
4. Build & output settings: defaults are correct.
5. **Don't deploy yet** — add env vars first.

### 3. Environment variables

In Vercel project settings → Environment Variables, add every key from `.env.local` (skip `NEXT_PUBLIC_APP_URL` for now — we'll fix it after the first deploy gives us a URL):

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
ADMIN_EMAIL
NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY
IMAGEKIT_PRIVATE_KEY
GEMINI_API_KEY
GROQ_API_KEY            # optional
OPENROUTER_API_KEY      # optional
OPENAI_API_KEY          # optional
ANTHROPIC_API_KEY       # optional
```

Apply each to **Production**, **Preview**, and **Development** unless you have a reason not to.

### 4. First deploy

Click **Deploy**. Wait 2–3 minutes. Vercel gives you a URL like `https://qissa-<hash>.vercel.app`.

### 5. Add the production URL

1. Add `NEXT_PUBLIC_APP_URL=https://<your-url>.vercel.app` to Vercel env vars.
2. Trigger a fresh deploy from the dashboard so the sitemap + manifest + OG metadata pick it up.

### 6. Custom domain (optional)

1. Vercel → Domains → add your domain.
2. Add the DNS records Vercel shows you.
3. Once verified, update `NEXT_PUBLIC_APP_URL` to your domain and redeploy.

### 7. Post-deploy verification

- [ ] Visit the production URL in Chrome → Install icon should appear in the address bar
- [ ] Install as PWA → opens fullscreen, icon on home screen
- [ ] Open a story, then toggle airplane mode → reload — page comes back from cache
- [ ] Sign in at `/admin/login` (the admin user from Phase 4 setup)
- [ ] Run Lighthouse mobile: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90, PWA badge present

## Roadmap

| Phase | Status |
|---|---|
| 1 — Project bootstrap | ✅ |
| 2 — Supabase clients | ✅ |
| 3 — Database schema, migrations, seed | ✅ |
| 4 — Admin auth gating | ✅ |
| 5 — Admin CRUD (categories, tones, languages, AI config) | ✅ |
| 6 — AI provider adapter system | ✅ |
| 7 — Story creation + parts + live translation queue | ✅ |
| 8 — Public reader pages | ✅ |
| 9 — Reader (themes, RTL, pinch-zoom, progress) | ✅ |
| 10 — PWA + SEO + deploy | ✅ |

**Phase 1.5 polish** (post-MVP):
- Glossary auto-extraction from translations
- Per-paragraph alignment UI in the reader
- Admin cost-tracking dashboard from `translation_jobs`
- Drag-to-reorder for categories / parts (currently number-based)
- Switch to `@serwist/next` for build-asset precaching
