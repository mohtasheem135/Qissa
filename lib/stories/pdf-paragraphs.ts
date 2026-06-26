/**
 * Pure paragraph reconstruction from pdf.js text items — no pdf.js / DOM
 * dependency, so it runs anywhere and is unit-testable on synthetic input.
 * [pdf-extract.ts](./pdf-extract.ts) does the browser-only pdf.js I/O and
 * hands the per-page items here.
 *
 * Output: a single string whose paragraphs are separated by blank lines
 * (`\n\n`) — the contract `splitParagraphs` and `smartSplit` consume.
 *
 * Strategy: group each page's items into lines (pdf.js `hasEOL` + baseline
 * delta), lines into paragraphs (vertical gap > 1.5× median, or short line +
 * indented next line), de-hyphenate wrapped words, and merge a paragraph that
 * flows across a page boundary (previous paragraph didn't end a sentence and
 * the next page's first line isn't indented).
 */

/** The subset of pdf.js `TextItem` fields we rely on. */
export interface PdfTextItem {
  str: string;
  /** 6-element matrix; [4] = x, [5] = y (baseline), in PDF points. */
  transform: number[];
  width: number;
  height: number;
  /** pdf.js's own "followed by a line break" flag — our primary line signal. */
  hasEOL: boolean;
}

interface Line {
  text: string;
  /** Baseline y of the line (PDF points; larger = higher on the page). */
  y: number;
  xStart: number;
  xEnd: number;
}

interface Paragraph {
  text: string;
  /** First line sits notably right of the page's left margin (indent style). */
  firstLineIndented: boolean;
}

/** Reconstruct paragraph-segmented text from one entry of items per page. */
export function reconstructText(pages: PdfTextItem[][]): string {
  const doc: Paragraph[] = [];
  for (const items of pages) {
    appendPage(doc, buildParagraphs(buildLines(items)));
  }
  return doc
    .map((p) => p.text.trim())
    .filter((t) => t.length > 0)
    .join("\n\n");
}

/** Median of positive numbers, or `fallback` when there are none. */
function median(values: number[], fallback: number): number {
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return fallback;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Group a page's text items into lines. Primary line-break signal is pdf.js's
 * `hasEOL`; a baseline drop larger than half the median glyph height is the
 * backstop for PDFs that don't set it. Words within a line get a space when a
 * real horizontal gap separates two items (many PDFs split a line into items).
 */
function buildLines(items: PdfTextItem[]): Line[] {
  if (items.length === 0) return [];

  const medianHeight = median(
    items.map((it) => it.height),
    10,
  );
  const sameLineTolerance = medianHeight * 0.5;
  const spaceThreshold = medianHeight * 0.2;

  const lines: Line[] = [];
  let text = "";
  let lineY = 0;
  let xStart = 0;
  let xEnd = 0;
  let prevEndX = 0;
  let open = false;

  const closeLine = () => {
    if (!open) return;
    lines.push({ text: text.replace(/\s+$/u, ""), y: lineY, xStart, xEnd });
    open = false;
    text = "";
  };

  for (const item of items) {
    const x = item.transform[4];
    const y = item.transform[5];
    const itemEndX = x + item.width;

    if (open && Math.abs(y - lineY) > sameLineTolerance) {
      // Baseline moved without a prior EOL — start a new line.
      closeLine();
    }

    if (!open) {
      open = true;
      text = item.str;
      lineY = y;
      xStart = x;
      xEnd = itemEndX;
      prevEndX = itemEndX;
    } else {
      const needsSpace =
        item.str.length > 0 &&
        !/\s$/u.test(text) &&
        !/^\s/u.test(item.str) &&
        x - prevEndX > spaceThreshold;
      text += (needsSpace ? " " : "") + item.str;
      xStart = Math.min(xStart, x);
      xEnd = Math.max(xEnd, itemEndX);
      prevEndX = itemEndX;
    }

    if (item.hasEOL) closeLine();
  }
  closeLine();

  return lines.filter((l) => l.text.trim().length > 0);
}

/**
 * Group lines into paragraphs. A paragraph break is detected when the vertical
 * gap to the next line exceeds 1.5× the page's median line gap (spaced
 * paragraphs), OR the next line is indented relative to the page's left margin
 * (classic first-line-indent prose — the reliable signal even in justified text
 * where every line reaches the right margin). Lines inside a paragraph are
 * joined with de-hyphenation.
 */
function buildParagraphs(lines: Line[]): Paragraph[] {
  if (lines.length === 0) return [];

  const leftMargin = Math.min(...lines.map((l) => l.xStart));
  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) gaps.push(lines[i - 1].y - lines[i].y);
  const medianGap = median(gaps, 0);
  // A first-line indent is ~1–2 em; line gap ≈ 1.2 em, so ~0.5× the gap is a
  // safe floor that ignores sub-point jitter but catches a real indent.
  const indentThreshold = Math.max((medianGap || 12) * 0.5, 6);

  const isIndented = (line: Line) => line.xStart > leftMargin + indentThreshold;

  const paragraphs: Paragraph[] = [];
  let buffer = lines[0].text;
  let firstLineIndented = isIndented(lines[0]);

  for (let i = 1; i < lines.length; i++) {
    const prev = lines[i - 1];
    const line = lines[i];
    const gap = prev.y - line.y;
    const breakHere = (medianGap > 0 && gap > medianGap * 1.5) || isIndented(line);

    if (breakHere) {
      paragraphs.push({ text: buffer, firstLineIndented });
      buffer = line.text;
      firstLineIndented = isIndented(line);
    } else {
      buffer = joinLines(buffer, line.text);
    }
  }
  paragraphs.push({ text: buffer, firstLineIndented });
  return paragraphs;
}

/**
 * Stitch a page's paragraphs onto the running document. If the previous
 * paragraph doesn't end on sentence-final punctuation and this page's first
 * paragraph isn't indented, they're one paragraph flowing across the page
 * boundary — merge rather than emit a false break.
 */
function appendPage(doc: Paragraph[], pageParagraphs: Paragraph[]): void {
  if (pageParagraphs.length === 0) return;

  const first = pageParagraphs[0];
  const tail = doc[doc.length - 1];
  if (tail && !endsSentence(tail.text) && !first.firstLineIndented) {
    tail.text = joinLines(tail.text, first.text);
    doc.push(...pageParagraphs.slice(1));
  } else {
    doc.push(...pageParagraphs);
  }
}

/** Join two lines, de-hyphenating a soft line-break hyphen between letters. */
function joinLines(a: string, b: string): string {
  const left = a.replace(/\s+$/u, "");
  const right = b.replace(/^\s+/u, "");
  if (!left) return right;
  if (!right) return left;
  // Drop a trailing hyphen only when a letter precedes it and the next line
  // continues lowercase — a wrapped word, not a real hyphenated compound.
  if (/[A-Za-zÀ-ɏ]-$/u.test(left) && /^[a-zß-ÿ]/u.test(right)) {
    return left.slice(0, -1) + right;
  }
  return `${left} ${right}`;
}

/** Whether text ends on sentence-final punctuation (Latin + Indic danda). */
function endsSentence(text: string): boolean {
  return /[.!?…।॥]["'”’)\]]*\s*$/u.test(text.trimEnd());
}
