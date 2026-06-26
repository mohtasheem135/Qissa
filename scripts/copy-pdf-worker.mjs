// Copies the pdf.js worker into public/ so the browser can load it from a
// stable, origin-relative URL (`/pdf.worker.min.mjs`). We ship it from public/
// instead of resolving it through Turbopack because the bundler treats deep
// node_modules .mjs assets as foreign — a static file is deterministic in dev,
// prod, and on Vercel. The copy keeps the worker version-matched to the
// installed pdfjs-dist (a mismatch throws "API version does not match Worker
// version" at runtime). Wired to `postinstall` + `prebuild` in package.json.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs");
const dest = resolve(root, "public/pdf.worker.min.mjs");

if (!existsSync(src)) {
  // pdfjs-dist not installed yet (e.g. a partial install) — skip quietly so we
  // never fail the lifecycle hook; the next install/build will pick it up.
  console.warn("[copy-pdf-worker] pdfjs-dist worker not found; skipping.");
  process.exit(0);
}

mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log("[copy-pdf-worker] public/pdf.worker.min.mjs updated.");
