"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { extractPdfText } from "@/lib/stories/pdf-extract";
import { DEFAULT_TARGET_WORDS, smartSplit } from "@/lib/stories/smart-split";
import { wordCount } from "@/lib/utils/word-count";

interface ParsedPart {
  label: string;
  text: string;
}

/** Where the raw text comes from. */
type ImportSource = "paste" | "pdf";
/** How that text is divided into parts. */
type ImportMode = "separator" | "auto";

interface BulkImportDialogProps {
  triggerLabel?: string;
  /** Pre-select the source. "pdf" opens straight onto the PDF picker. */
  defaultSource?: ImportSource;
  onImport: (parts: ParsedPart[]) => void;
}

const DEFAULT_SEPARATOR = "---";

type PdfStatus = "idle" | "extracting" | "done" | "error";

export function BulkImportDialog({
  triggerLabel = "Bulk import",
  defaultSource = "paste",
  onImport,
}: BulkImportDialogProps) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<ImportSource>(defaultSource);
  // A whole-document PDF wants auto-split; a hand-pasted dump usually has separators.
  const [mode, setMode] = useState<ImportMode>(defaultSource === "pdf" ? "auto" : "separator");
  const [separator, setSeparator] = useState(DEFAULT_SEPARATOR);
  const [text, setText] = useState("");
  const [targetWords, setTargetWords] = useState(DEFAULT_TARGET_WORDS);

  // PDF extraction state (browser-side, no upload).
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>("idle");
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState<{ page: number; total: number } | null>(null);
  const [pdfName, setPdfName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parts = useMemo<ParsedPart[]>(() => {
    if (!text.trim()) return [];
    if (mode === "auto") {
      return smartSplit(text, { targetWords: targetWords > 0 ? targetWords : DEFAULT_TARGET_WORDS });
    }
    if (!separator.trim()) return [];
    // Match the separator on its own line (most natural for prose).
    const pattern = new RegExp(`\\n\\s*${escapeForRegex(separator)}\\s*\\n`, "g");
    return text
      .split(pattern)
      .map((chunk, idx) => ({
        label: `Part ${idx + 1}`,
        text: chunk.trim(),
      }))
      .filter((p) => p.text.length > 0);
  }, [mode, text, separator, targetWords]);

  async function handlePdfFile(file: File) {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setPdfStatus("error");
      setPdfError("That's not a PDF — choose a .pdf file.");
      return;
    }
    setPdfName(file.name);
    setPdfStatus("extracting");
    setPdfError(null);
    setPdfProgress(null);
    try {
      const buffer = await file.arrayBuffer();
      const extracted = await extractPdfText(buffer, {
        onProgress: (page, total) => setPdfProgress({ page, total }),
      });
      if (!extracted.trim()) {
        setPdfStatus("error");
        setPdfError(
          "No selectable text found — this PDF is likely scanned images. OCR isn't supported; paste the text manually.",
        );
        return;
      }
      setMode("auto");
      setText(extracted);
      setPdfStatus("done");
    } catch (err) {
      setPdfStatus("error");
      setPdfError(err instanceof Error ? err.message : "Could not read that PDF.");
    }
  }

  function handleConfirm() {
    onImport(parts);
    setOpen(false);
    setText("");
    resetPdf();
  }

  function resetPdf() {
    setPdfStatus("idle");
    setPdfError(null);
    setPdfProgress(null);
    setPdfName(null);
  }

  const isPdf = source === "pdf";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isPdf ? "Import from PDF" : "Bulk import parts"}</DialogTitle>
          <DialogDescription>
            {isPdf
              ? "Upload a PDF — its text is extracted in your browser for you to review, then split into parts. Confirming replaces the current parts list."
              : "Paste the whole story and split it into parts. Confirming replaces the current parts list."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Source: paste vs PDF */}
          <div className="bg-muted/40 inline-flex w-full rounded-md border p-0.5">
            {(["paste", "pdf"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSource(s)}
                aria-pressed={source === s}
                className={`flex-1 rounded px-2 py-1.5 text-xs transition-colors ${
                  source === s
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {s === "paste" ? "Paste text" : "From PDF"}
              </button>
            ))}
          </div>

          {/* PDF picker */}
          {isPdf ? (
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handlePdfFile(file);
                  event.target.value = "";
                }}
              />
              <div className="flex flex-col gap-3 rounded-md border border-dashed p-4 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pdfStatus === "extracting"}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {pdfStatus === "extracting"
                    ? "Extracting…"
                    : pdfName
                      ? "Choose another PDF"
                      : "Choose PDF"}
                </Button>
                <p className="text-muted-foreground text-xs">
                  {pdfStatus === "extracting" ? (
                    pdfProgress ? (
                      `Reading page ${pdfProgress.page} of ${pdfProgress.total}…`
                    ) : (
                      "Reading PDF…"
                    )
                  ) : pdfStatus === "done" && pdfName ? (
                    <>
                      <strong>{pdfName}</strong> — {wordCount(text)} words extracted. Review and
                      edit below.
                    </>
                  ) : (
                    "Selectable-text PDFs only — scanned images aren't supported (no OCR)."
                  )}
                </p>
              </div>
              {pdfError ? <p className="text-destructive text-xs">{pdfError}</p> : null}
            </div>
          ) : null}

          {/* Split mode */}
          <div className="bg-muted/40 inline-flex w-full rounded-md border p-0.5">
            {(["separator", "auto"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`flex-1 rounded px-2 py-1.5 text-xs transition-colors ${
                  mode === m
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "separator" ? "By separator" : "Auto-split"}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
            {mode === "separator" ? (
              <div className="space-y-2 sm:w-32">
                <Label htmlFor="bulk-sep">Separator</Label>
                <Input
                  id="bulk-sep"
                  value={separator}
                  onChange={(event) => setSeparator(event.target.value)}
                  placeholder="---"
                />
              </div>
            ) : (
              <div className="space-y-2 sm:w-44">
                <Label htmlFor="bulk-target">Target words per part</Label>
                <Input
                  id="bulk-target"
                  type="number"
                  min={50}
                  step={50}
                  value={targetWords}
                  onChange={(event) => setTargetWords(Number(event.target.value))}
                  placeholder={String(DEFAULT_TARGET_WORDS)}
                />
              </div>
            )}
            <p className="text-muted-foreground text-xs sm:pb-2">
              Detected: <strong>{parts.length}</strong> part{parts.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bulk-text">{isPdf ? "Extracted text (editable)" : "Pasted text"}</Label>
            <Textarea
              id="bulk-text"
              rows={8}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={
                isPdf
                  ? "Choose a PDF above to extract its text here — then review and edit before splitting."
                  : mode === "auto"
                    ? "Paste the whole story. Parts split at paragraph boundaries near your target length."
                    : "Part 1 text here…\n\n---\n\nPart 2 text here…"
              }
              className="font-mono text-xs sm:min-h-72"
            />
          </div>

          {parts.length > 0 ? (
            <div className="bg-muted/30 max-h-48 space-y-2 overflow-auto rounded-md p-3 text-xs">
              {parts.map((p, i) => (
                <div key={i}>
                  <strong>{p.label}</strong>{" "}
                  <span className="text-muted-foreground tabular-nums">
                    ({wordCount(p.text)} words):
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {p.text.slice(0, 120)}
                    {p.text.length > 120 ? "…" : ""}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={parts.length === 0} onClick={handleConfirm}>
            Use {parts.length} part{parts.length === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function escapeForRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
