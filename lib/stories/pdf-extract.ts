/**
 * Extract a story's text from a PDF **in the browser**, with paragraph breaks
 * reconstructed so the output reads like the source prose.
 *
 * This module is the pdf.js I/O half; the pure, DOM-free reconstruction lives
 * in [pdf-paragraphs.ts](./pdf-paragraphs.ts) (and is unit-tested there).
 *
 * Output contract: a single string whose paragraphs are separated by blank
 * lines (`\n\n`) — exactly what `splitParagraphs` (lib/reader/paragraphs.ts)
 * and `smartSplit` (lib/stories/smart-split.ts) consume, so the extracted text
 * flows straight into the existing parts pipeline with no schema changes.
 *
 * Browser-only: pdf.js references `DOMMatrix`/canvas globals, so we load it via
 * a dynamic `import()` *inside* the function — it must never evaluate during
 * SSR/prerender. The worker is shipped as a static file from `public/`
 * (see scripts/copy-pdf-worker.mjs) and version-matched to pdfjs-dist.
 *
 * Scanned/image-only PDFs yield little or no text — the caller treats an empty
 * result as "no selectable text" (OCR is out of scope).
 */

import { reconstructText, type PdfTextItem } from "./pdf-paragraphs";

export interface ExtractPdfOptions {
  /** Progress callback, fired once per page after it is processed. */
  onProgress?: (page: number, totalPages: number) => void;
}

let workerConfigured = false;

/**
 * Extract paragraph-segmented text from a PDF's bytes. Returns "" when the PDF
 * has no extractable text.
 */
export async function extractPdfText(
  data: ArrayBuffer,
  options: ExtractPdfOptions = {},
): Promise<string> {
  const pdfjs = await import("pdfjs-dist");

  // Point pdf.js at the worker we copy into public/ at install/build time.
  // Setting workerSrc once is enough; it's a module-global on pdf.js.
  if (!workerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    workerConfigured = true;
  }

  // Copy into a fresh Uint8Array: pdf.js may transfer/detach the buffer.
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(data) });
  const pdf = await loadingTask.promise;

  try {
    const pages: PdfTextItem[][] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      // pdf.js types items as TextItem | TextMarkedContent; narrow via `unknown`
      // because PdfTextItem is a structural subset, not their exact type.
      pages.push((content.items as unknown[]).filter(isTextItem));
      options.onProgress?.(pageNum, pdf.numPages);
      page.cleanup();
    }
    return reconstructText(pages);
  } finally {
    // Release the worker-side document so memory is reclaimed promptly.
    await loadingTask.destroy();
  }
}

function isTextItem(item: unknown): item is PdfTextItem {
  return typeof item === "object" && item !== null && "str" in item;
}
