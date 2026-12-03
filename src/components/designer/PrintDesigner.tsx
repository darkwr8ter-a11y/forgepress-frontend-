"use client";

import React, { useRef, useState } from "react";
import Papa from "papaparse";
import {
  Type,
  ImagePlus,
  Upload,
  FileSpreadsheet,
  Eye,
  Trash2,
  RotateCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  Lock,
  Sparkles,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  DesignDocument,
  DesignElement,
  PreflightCheck,
  Product,
  ProductTemplate,
} from "@/lib/types";
import { computeClientTextFit } from "@/lib/designerUtils";
import { apiFetch } from "@/lib/api";

const SWATCHES = [
  "#FFFFFF",
  "#F6F4EF",
  "#181B20",
  "#1A302A",
  "#D9532F",
  "#111317",
  "#DDD7C9",
  "#2F584D",
];

const SAMPLE_RACE_CSV = `BibNumber,RunnerName,Category,EventName,Series,Time
1001,ALEXANDER VANDERBILT-MONTGOMERY,WAVE A · ELITE OPEN,APEX TRAIL HALF MARATHON 2026,NORTH RIDGE ENDURO,01:14:22
1002,MAYA CHEN,WAVE A · PRO WOMEN,APEX TRAIL HALF MARATHON 2026,NORTH RIDGE ENDURO,01:18:05
1003,JORDAN PATEL,WAVE B · MASTERS 40+,APEX TRAIL HALF MARATHON 2026,NORTH RIDGE ENDURO,01:24:41
1004,CHLOE HENDERSON-WILLIAMS,WAVE B · OPEN WOMEN,APEX TRAIL HALF MARATHON 2026,NORTH RIDGE ENDURO,01:29:15
1005,LIAM O'CONNOR,WAVE C · CLUB RUNNER,APEX TRAIL HALF MARATHON 2026,NORTH RIDGE ENDURO,01:35:08`;

export interface CsvMergeState {
  filePath: string | null;
  fileName: string | null;
  headers: string[];
  rows: Array<Record<string, string>>;
}

export interface UploadedArtworkState {
  storagePath: string | null;
  fileName: string | null;
  fileMime: string | null;
  previewUrl: string | null;
}

interface PrintDesignerProps {
  product: Product;
  templates: ProductTemplate[];
  designMode: "designer" | "upload";
  onDesignModeChange: (mode: "designer" | "upload") => void;
  design: DesignDocument;
  onDesignChange: (next: DesignDocument) => void;
  uploadedArtwork: UploadedArtworkState;
  onUploadedArtworkChange: (next: UploadedArtworkState) => void;
  csvState: CsvMergeState;
  onCsvStateChange: (next: CsvMergeState) => void;
  preflightScore: number;
  preflightChecks: PreflightCheck[];
  isSignedIn: boolean;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(Math.max(v, min), max);
}

export function PrintDesigner({
  product,
  templates,
  designMode,
  onDesignModeChange,
  design,
  onDesignChange,
  uploadedArtwork,
  onUploadedArtworkChange,
  csvState,
  onCsvStateChange,
  preflightScore,
  preflightChecks,
  isSignedIn,
}: PrintDesignerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(design.elements[0]?.id || null);
  const [proofPreviewMode, setProofPreviewMode] = useState(false);
  const [activeTab, setActiveTab] = useState<"layers" | "upload" | "csv">("layers");
  const [csvRowIdx, setCsvRowIdx] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const safeZoneRef = useRef<HTMLDivElement | null>(null);

  const selectedElement = design.elements.find((e) => e.id === selectedId) || null;
  const activeCsvRow = csvState.rows[csvRowIdx] || null;

  function applyTemplate(tpl: ProductTemplate) {
    const nextElements: DesignElement[] = (tpl.placeholders || []).map((p) => ({
      id: p.id,
      type: p.type,
      key: p.key,
      label: p.label,
      text: p.defaultText || "",
      xPct: p.xPct,
      yPct: p.yPct,
      wPct: p.wPct,
      hPct: p.hPct,
      rotationDeg: 0,
      fontFamily: p.fontFamily,
      fontSizePt: p.fontSizePt,
      minFontSizePt: p.minFontSizePt,
      maxFontSizePt: p.maxFontSizePt,
      trackingEm: p.trackingEm,
      minTrackingEm: p.minTrackingEm,
      shrinkToFit: p.shrinkToFit,
      align: p.align,
      color: p.color,
      bold: p.bold,
      uppercase: p.uppercase,
      csvColumn: p.csvColumn,
    }));

    onDesignChange({
      ...design,
      templateId: tpl.id,
      backgroundColor: tpl.canvas_config.backgroundColor,
      accentColor: tpl.canvas_config.accentColor,
      shape: tpl.canvas_config.shape,
      cornerRadiusMm: tpl.canvas_config.cornerRadiusMm,
      elements: nextElements,
    });
    setSelectedId(nextElements[0]?.id || null);
  }

  function updateElement(id: string, patch: Partial<DesignElement>) {
    onDesignChange({
      ...design,
      elements: design.elements.map((el) => {
        if (el.id !== id) return el;
        const merged = { ...el, ...patch };
        // Strictly constrain element inside the 0..100% printable safe zone (§06)
        const wPct = clamp(Number(merged.wPct ?? 50), 8, 100);
        const hPct = clamp(Number(merged.hPct ?? 14), 6, 100);
        const xPct = clamp(Number(merged.xPct ?? 5), 0, 100 - wPct);
        const yPct = clamp(Number(merged.yPct ?? 5), 0, 100 - hPct);
        return { ...merged, xPct, yPct, wPct, hPct };
      }),
    });
  }

  function addTextLayer() {
    const newEl: DesignElement = {
      id: `txt-${Date.now()}`,
      type: "text",
      label: "Custom Text",
      text: "NEW TEXT LAYER",
      xPct: 12,
      yPct: 42,
      wPct: 76,
      hPct: 16,
      rotationDeg: 0,
      fontFamily: "Space Grotesk",
      fontSizePt: 18,
      minFontSizePt: 8,
      maxFontSizePt: 48,
      trackingEm: 0.04,
      minTrackingEm: -0.04,
      shrinkToFit: true,
      align: "center",
      color: design.backgroundColor === "#181B20" || design.backgroundColor === "#12211D" ? "#FFFFFF" : "#141619",
      bold: true,
      uppercase: false,
    };
    onDesignChange({ ...design, elements: [...design.elements, newEl] });
    setSelectedId(newEl.id);
    onDesignModeChange("designer");
  }

  function handleLogoImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setUploadError("Logo image must be under 4 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const newEl: DesignElement = {
        id: `img-${Date.now()}`,
        type: "image",
        label: file.name.slice(0, 22),
        imageDataUrl: dataUrl,
        xPct: 35,
        yPct: 10,
        wPct: 30,
        hPct: 26,
        rotationDeg: 0,
      };
      onDesignChange({ ...design, elements: [...design.elements, newEl] });
      setSelectedId(newEl.id);
      onDesignModeChange("designer");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function removeElement(id: string) {
    const next = design.elements.filter((e) => e.id !== id);
    onDesignChange({ ...design, elements: next });
    setSelectedId(next[0]?.id || null);
  }

  // Pointer drag strictly clamped inside the safe print area (§06)
  function startDrag(e: React.PointerEvent, el: DesignElement) {
    if (proofPreviewMode) return;
    e.stopPropagation();
    setSelectedId(el.id);
    const rect = safeZoneRef.current?.getBoundingClientRect();
    if (!rect) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startXPct = el.xPct;
    const startYPct = el.yPct;

    function onMove(ev: PointerEvent) {
      if (!rect) return;
      const dxPct = ((ev.clientX - startClientX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startClientY) / rect.height) * 100;
      updateElement(el.id, {
        xPct: clamp(Math.round((startXPct + dxPct) * 10) / 10, 0, 100 - el.wPct),
        yPct: clamp(Math.round((startYPct + dyPct) * 10) / 10, 0, 100 - el.hPct),
      });
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // Direct finished artwork upload (PDF, SVG, AI, PNG)
  async function handleFinishedArtworkUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);

    try {
      if (isSignedIn) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await apiFetch<{
          storagePath: string;
          fileName: string;
          fileMime: string;
          previewUrl: string | null;
        }>("/api/v1/designs/upload-artwork", { method: "POST", body: fd }, true);

        onUploadedArtworkChange({
          storagePath: res.storagePath,
          fileName: res.fileName,
          fileMime: res.fileMime,
          previewUrl: res.previewUrl,
        });
      } else {
        // Local browser preview before sign-in
        const localUrl =
          file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
        onUploadedArtworkChange({
          storagePath: null,
          fileName: file.name,
          fileMime: file.type || "application/octet-stream",
          previewUrl: localUrl,
        });
      }
      onDesignModeChange("upload");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  // CSV Variable-Data Upload & Parse (§07)
  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);

    try {
      if (isSignedIn) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await apiFetch<{
          storagePath: string;
          fileName: string;
          headers: string[];
          rows: Array<Record<string, string>>;
        }>("/api/v1/designs/upload-csv", { method: "POST", body: fd }, true);

        onCsvStateChange({
          filePath: res.storagePath,
          fileName: res.fileName,
          headers: res.headers,
          rows: res.rows,
        });
        setCsvRowIdx(0);
      } else {
        const text = await file.text();
        loadCsvFromText(text, file.name);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "CSV upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function loadCsvFromText(csvText: string, fileName: string) {
    const parsed = Papa.parse<Record<string, string>>(csvText.trim(), {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });
    const headers = (parsed.meta.fields || []).filter(Boolean);
    const rows = parsed.data.filter((r) =>
      Object.values(r).some((v) => String(v || "").trim().length > 0)
    );
    onCsvStateChange({
      filePath: null,
      fileName,
      headers,
      rows,
    });
    setCsvRowIdx(0);
  }

  function downloadSampleCsv() {
    const blob = new Blob([SAMPLE_RACE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ForgePress_Sample_${product.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const aspectRatio = Math.max(
    0.55,
    Math.min(2.3, design.widthMm / Math.max(1, design.heightMm))
  );

  // Resolve CSV text for live canvas preview
  function getDisplayText(el: DesignElement): string {
    let txt = el.text || "";
    if (activeCsvRow && el.csvColumn) {
      const matchKey = Object.keys(activeCsvRow).find(
        (k) => k.trim().toLowerCase() === el.csvColumn!.trim().toLowerCase()
      );
      if (matchKey && activeCsvRow[matchKey]) {
        txt = activeCsvRow[matchKey];
      }
    }
    return txt;
  }

  return (
    <div className="rounded-2xl border border-paper-300 bg-paper-50 shadow-card">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-300 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onDesignModeChange("designer");
              setActiveTab("layers");
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              designMode === "designer" && activeTab === "layers"
                ? "bg-forest-900 text-paper-50"
                : "bg-paper-200/70 text-ink-700 hover:bg-paper-200"
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            In-Browser Designer
          </button>

          <button
            type="button"
            onClick={() => {
              onDesignModeChange("upload");
              setActiveTab("upload");
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              designMode === "upload" || activeTab === "upload"
                ? "bg-forest-900 text-paper-50"
                : "bg-paper-200/70 text-ink-700 hover:bg-paper-200"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Finished File
          </button>

          {product.supports_csv_merge && (
            <button
              type="button"
              onClick={() => {
                onDesignModeChange("designer");
                setActiveTab("csv");
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "csv"
                  ? "bg-signal-500 text-white"
                  : "bg-signal-100 text-signal-700 hover:bg-signal-500 hover:text-white"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV Variable-Data
              {csvState.rows.length > 0 && (
                <span className="rounded bg-white/25 px-1.5 font-mono text-[10px]">
                  {csvState.rows.length} rows
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold ${
              preflightScore >= 90
                ? "bg-emerald-100 text-emerald-900"
                : "bg-amber-100 text-amber-900"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Preflight {preflightScore}/100
          </span>

          <button
            type="button"
            onClick={() => setProofPreviewMode(!proofPreviewMode)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
              proofPreviewMode
                ? "border-signal-500 bg-signal-500 text-white"
                : "border-paper-300 bg-white text-ink-800 hover:border-ink-500"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {proofPreviewMode ? "Exit Proof View" : "Real-Time Proof"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12">
        {/* Interactive Constrained Print Canvas */}
        <div className="flex flex-col items-center justify-between border-b border-paper-300 bg-drafting-grid p-5 sm:p-8 lg:col-span-7 lg:border-b-0 lg:border-r">
          {/* Print-zone Legend */}
          <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-ink-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-red-500 bg-red-50" />
                Bleed (+{design.bleedMm}mm)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm border border-ink-900" />
                Trim ({design.widthMm}×{design.heightMm}mm)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-emerald-600" />
                Locked Safe Zone (-{design.safeMarginMm}mm)
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-semibold text-forest-800">
              <Lock className="h-3 w-3" /> Constrained Editing
            </span>
          </div>

          {/* Outer Bleed Wrapper */}
          <div className="relative flex w-full max-w-lg items-center justify-center py-2">
            <div
              className="relative w-full overflow-hidden border border-dashed border-red-400/80 p-3 shadow-elevated transition-all"
              style={{
                aspectRatio: `${aspectRatio}`,
                backgroundColor:
                  designMode === "designer" ? design.backgroundColor : "#FDFCF9",
                borderRadius:
                  design.shape === "rounded"
                    ? "14px"
                    : design.shape === "shield"
                      ? "18px 18px 42px 42px"
                      : "4px",
              }}
            >
              {/* Trim Line Box */}
              <div
                className="relative h-full w-full border border-ink-900/60 p-3 sm:p-4"
                style={{
                  borderRadius:
                    design.shape === "rounded"
                      ? "10px"
                      : design.shape === "shield"
                        ? "14px 14px 36px 36px"
                        : "2px",
                }}
              >
                {/* Accent Hairline */}
                {designMode === "designer" && (
                  <div
                    className="pointer-events-none absolute inset-1.5 border opacity-40"
                    style={{ borderColor: design.accentColor }}
                  />
                )}

                {/* LOCKED SAFE PRINT ZONE — elements CANNOT leave this box (§06) */}
                <div
                  ref={safeZoneRef}
                  onClick={() => setSelectedId(null)}
                  className={`relative h-full w-full overflow-hidden ${
                    proofPreviewMode
                      ? ""
                      : "border border-dashed border-emerald-600/70"
                  }`}
                >
                  {designMode === "upload" ? (
                    <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
                      {uploadedArtwork.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={uploadedArtwork.previewUrl}
                          alt="Uploaded Artwork Preview"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : uploadedArtwork.fileName ? (
                        <div className="rounded-lg border border-paper-300 bg-paper-100 p-4">
                          <div className="font-mono text-xs font-bold uppercase text-forest-900">
                            FINISHED ARTWORK ATTACHED
                          </div>
                          <div className="mt-1 font-display text-sm font-semibold text-ink-950">
                            {uploadedArtwork.fileName}
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-ink-500">
                            {uploadedArtwork.fileMime || "Vector/Print File"} · Server-verified at{" "}
                            {product.dpi} DPI
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-ink-500">
                          Upload a finished PDF, SVG, AI, or PNG on the right panel to preview it
                          inside the trim zone.
                        </div>
                      )}
                    </div>
                  ) : (
                    design.elements.map((el) => {
                      const isSelected = selectedId === el.id && !proofPreviewMode;
                      const displayTxt = getDisplayText(el);
                      const approxW = 420 * (el.wPct / 100);
                      const approxH = (420 / aspectRatio) * (el.hPct / 100);
                      const fit =
                        el.type === "text"
                          ? computeClientTextFit(
                              { ...el, text: displayTxt },
                              approxW,
                              approxH,
                              420 / Math.max(140, design.widthMm * 2.4)
                            )
                          : null;

                      return (
                        <div
                          key={el.id}
                          onPointerDown={(e) => startDrag(e, el)}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!proofPreviewMode) setSelectedId(el.id);
                          }}
                          style={{
                            left: `${el.xPct}%`,
                            top: `${el.yPct}%`,
                            width: `${el.wPct}%`,
                            height: `${el.hPct}%`,
                            transform: el.rotationDeg
                              ? `rotate(${el.rotationDeg}deg)`
                              : undefined,
                          }}
                          className={`absolute flex select-none items-center overflow-hidden transition-shadow ${
                            proofPreviewMode
                              ? "cursor-default"
                              : "cursor-grab active:cursor-grabbing"
                          } ${
                            isSelected
                              ? "z-20 ring-2 ring-signal-500 ring-offset-1"
                              : !proofPreviewMode
                                ? "hover:ring-1 hover:ring-ink-400/70"
                                : ""
                          }`}
                        >
                          {el.type === "text" && fit ? (
                            <div
                              className="w-full whitespace-nowrap px-1 leading-none"
                              style={{
                                color: el.color || "#141619",
                                textAlign: el.align || "center",
                                fontFamily: (el.fontFamily || "").toLowerCase().includes("mono")
                                  ? "var(--font-mono), monospace"
                                  : "var(--font-display), sans-serif",
                                fontWeight: el.bold ? 700 : 500,
                                fontSize: `${fit.fontSizePx}px`,
                                letterSpacing: `${fit.trackingEm}em`,
                              }}
                            >
                              {fit.renderedText || " "}
                            </div>
                          ) : el.type === "image" && el.imageDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={el.imageDataUrl}
                              alt={el.label || "Uploaded logo"}
                              className="h-full w-full object-contain pointer-events-none"
                            />
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Live CSV Row Preview Stepper */}
          {csvState.rows.length > 0 && designMode === "designer" && (
            <div className="mt-4 flex w-full max-w-lg items-center justify-between rounded-lg border border-forest-800 bg-forest-950 px-3.5 py-2 text-xs text-paper-100">
              <div className="flex items-center gap-2 font-mono">
                <Sparkles className="h-3.5 w-3.5 text-signal-500" />
                <span>
                  CSV Row {csvRowIdx + 1} / {csvState.rows.length} (Live Shrink-to-Fit)
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setCsvRowIdx((i) => (i > 0 ? i - 1 : csvState.rows.length - 1))
                  }
                  className="rounded bg-forest-800 p-1 hover:bg-forest-700"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCsvRowIdx((i) => (i + 1) % csvState.rows.length)}
                  className="rounded bg-forest-800 p-1 hover:bg-forest-700"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Preflight Check Strip */}
          <div className="mt-4 grid w-full max-w-lg grid-cols-2 gap-2">
            {preflightChecks.map((chk) => (
              <div
                key={chk.label}
                className="flex items-start gap-1.5 rounded-md border border-paper-300 bg-paper-50 px-2.5 py-1.5 text-[11px]"
              >
                {chk.passed ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                )}
                <div className="leading-tight">
                  <div className="font-semibold text-ink-900">{chk.label}</div>
                  <div className="text-[10px] text-ink-500">{chk.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Properties / Upload / CSV Panel */}
        <div className="p-5 lg:col-span-5">
          {uploadError && (
            <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
              {uploadError}
            </div>
          )}

          {activeTab === "upload" ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-ink-950">
                  Upload Finished Print Artwork
                </h3>
                <p className="mt-1 text-xs text-ink-600">
                  Already designed your file in Illustrator, Figma, or InDesign? Upload print-ready{" "}
                  <strong>PDF, SVG, AI, or high-res PNG</strong> directly.
                </p>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-paper-400 bg-paper-100/70 p-8 text-center transition hover:border-signal-500 hover:bg-signal-100/20">
                <Upload className="h-8 w-8 text-signal-500" />
                <span className="mt-2 text-sm font-semibold text-ink-900">
                  {uploading ? "Uploading securely..." : "Click to upload artwork file"}
                </span>
                <span className="mt-1 font-mono text-[11px] text-ink-500">
                  Accepted: .PDF · .SVG · .AI · .PNG (max 20MB)
                </span>
                <input
                  type="file"
                  accept=".pdf,.svg,.ai,.png,.jpg,.jpeg"
                  onChange={handleFinishedArtworkUpload}
                  className="hidden"
                />
              </label>

              {uploadedArtwork.fileName && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs">
                  <div>
                    <div className="font-semibold text-emerald-950">
                      {uploadedArtwork.fileName}
                    </div>
                    <div className="font-mono text-[10px] text-emerald-700">
                      Ready for proof v1 & {product.dpi} DPI output
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUploadedArtworkChange({
                        storagePath: null,
                        fileName: null,
                        fileMime: null,
                        previewUrl: null,
                      })
                    }
                    className="rounded p-1 text-emerald-900 hover:bg-emerald-200"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ) : activeTab === "csv" ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-ink-950">
                  CSV Variable-Data Merge Engine
                </h3>
                <p className="mt-1 text-xs text-ink-600">
                  Upload your runner, rider, or batch CSV. Our server generates{" "}
                  <strong>one print-ready 300 DPI PDF & PNG per row</strong> using per-placeholder
                  shrink-to-fit and horizontal tracking.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => loadCsvFromText(SAMPLE_RACE_CSV, "sample_race_entrants.csv")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-forest-900 px-3.5 py-2 text-xs font-semibold text-paper-50 hover:bg-forest-800"
                >
                  <Sparkles className="h-3.5 w-3.5 text-signal-500" />
                  Load Sample CSV (5 Rows)
                </button>
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-paper-300 bg-white px-3 py-2 text-xs font-semibold text-ink-800 hover:border-ink-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Template CSV
                </button>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-paper-400 bg-paper-100/70 p-6 text-center transition hover:border-signal-500">
                <FileSpreadsheet className="h-7 w-7 text-forest-800" />
                <span className="mt-2 text-xs font-semibold text-ink-900">
                  {uploading ? "Parsing CSV server-side..." : "Upload your own .CSV file"}
                </span>
                <span className="mt-0.5 font-mono text-[10px] text-ink-500">
                  Columns auto-bind to placeholders (e.g. BibNumber, RunnerName, Category)
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
              </label>

              {csvState.rows.length > 0 && (
                <div className="rounded-xl border border-paper-300 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-forest-900">
                      {csvState.fileName} ({csvState.rows.length} rows)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onCsvStateChange({ filePath: null, fileName: null, headers: [], rows: [] })
                      }
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Clear CSV
                    </button>
                  </div>
                  <div className="mt-2 max-h-40 overflow-auto rounded border border-paper-200">
                    <table className="w-full text-left font-mono text-[10px]">
                      <thead className="bg-paper-100 text-ink-600">
                        <tr>
                          <th className="px-2 py-1">#</th>
                          {csvState.headers.slice(0, 3).map((h) => (
                            <th key={h} className="px-2 py-1">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {csvState.rows.slice(0, 8).map((row, idx) => (
                          <tr
                            key={idx}
                            onClick={() => setCsvRowIdx(idx)}
                            className={`cursor-pointer border-t border-paper-200 ${
                              idx === csvRowIdx ? "bg-signal-100/60 font-semibold" : "hover:bg-paper-50"
                            }`}
                          >
                            <td className="px-2 py-1">{idx + 1}</td>
                            {csvState.headers.slice(0, 3).map((h) => (
                              <td key={h} className="max-w-[110px] truncate px-2 py-1">
                                {row[h]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* In-Browser Template & Layer Controls */
            <div className="space-y-4">
              {/* Template selector & quick add buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                        design.templateId === tpl.id
                          ? "border-forest-900 bg-forest-900 text-paper-50"
                          : "border-paper-300 bg-white text-ink-700 hover:border-ink-500"
                      }`}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={addTextLayer}
                    className="inline-flex items-center gap-1 rounded-md border border-paper-300 bg-white px-2.5 py-1 text-xs font-semibold text-ink-800 hover:border-signal-500"
                  >
                    <Type className="h-3.5 w-3.5" /> + Text
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-paper-300 bg-white px-2.5 py-1 text-xs font-semibold text-ink-800 hover:border-signal-500">
                    <ImagePlus className="h-3.5 w-3.5" /> + Logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml"
                      onChange={handleLogoImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Background swatches */}
              <div className="flex items-center justify-between rounded-lg border border-paper-200 bg-paper-100 px-3 py-2">
                <span className="font-mono text-[11px] font-semibold text-ink-600">
                  Canvas Base
                </span>
                <div className="flex items-center gap-1.5">
                  {SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onDesignChange({ ...design, backgroundColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`h-5 w-5 rounded-full border ${
                        design.backgroundColor === hex
                          ? "ring-2 ring-signal-500 ring-offset-1"
                          : "border-paper-400"
                      }`}
                      title={hex}
                    />
                  ))}
                  <input
                    type="color"
                    value={design.backgroundColor}
                    onChange={(e) =>
                      onDesignChange({ ...design, backgroundColor: e.target.value })
                    }
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
                  />
                </div>
              </div>

              {/* Layer Pills */}
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                  Layers (Click to edit · Drag inside safe zone)
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {design.elements.map((el) => (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => setSelectedId(el.id)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
                        selectedId === el.id
                          ? "border-signal-500 bg-signal-100 font-semibold text-signal-700"
                          : "border-paper-300 bg-white text-ink-700"
                      }`}
                    >
                      {el.label || el.key || (el.type === "image" ? "Logo" : "Text")}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Layer Inspector */}
              {selectedElement ? (
                <div className="space-y-4 rounded-xl border border-paper-300 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between border-b border-paper-200 pb-2.5">
                    <span className="font-mono text-xs font-bold text-ink-950">
                      {selectedElement.label || selectedElement.type.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeElement(selectedElement.id)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>

                  {selectedElement.type === "text" && (
                    <>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-ink-700">
                          Text Content
                        </label>
                        <input
                          type="text"
                          value={selectedElement.text || ""}
                          onChange={(e) =>
                            updateElement(selectedElement.id, { text: e.target.value })
                          }
                          className="h-9 w-full rounded-lg border border-paper-300 bg-paper-50/40 px-3 text-sm font-medium text-ink-950 focus:border-signal-500 focus:bg-white focus:outline-none"
                        />
                      </div>

                      {/* Font Family & Font Size with +/- Stepper */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-ink-700">
                            Font Family
                          </label>
                          <div className="relative">
                            <select
                              value={selectedElement.fontFamily || "Space Grotesk"}
                              onChange={(e) =>
                                updateElement(selectedElement.id, { fontFamily: e.target.value })
                              }
                              className="h-9 w-full appearance-none rounded-lg border border-paper-300 bg-white pl-3 pr-9 text-xs font-medium text-ink-900 focus:border-signal-500 focus:outline-none"
                            >
                              <option value="Space Grotesk">Space Grotesk (Geometric)</option>
                              <option value="JetBrains Mono">JetBrains Mono (Technical)</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <label className="text-[11px] font-semibold text-ink-700">
                              Font Size
                            </label>
                            <span className="font-mono text-[11px] font-bold text-ink-900">
                              {selectedElement.fontSizePt || 16}pt
                            </span>
                          </div>
                          <div className="flex h-9 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateElement(selectedElement.id, {
                                  fontSizePt: clamp(
                                    (selectedElement.fontSizePt || 16) - 1,
                                    selectedElement.minFontSizePt || 6,
                                    selectedElement.maxFontSizePt || 88
                                  ),
                                })
                              }
                              aria-label="Decrease font size"
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-paper-100 text-ink-800 transition hover:border-ink-500 hover:bg-paper-200"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="range"
                              min={selectedElement.minFontSizePt || 6}
                              max={selectedElement.maxFontSizePt || 88}
                              value={selectedElement.fontSizePt || 16}
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  fontSizePt: Number(e.target.value),
                                })
                              }
                              className="w-full accent-signal-500"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateElement(selectedElement.id, {
                                  fontSizePt: clamp(
                                    (selectedElement.fontSizePt || 16) + 1,
                                    selectedElement.minFontSizePt || 6,
                                    selectedElement.maxFontSizePt || 88
                                  ),
                                })
                              }
                              aria-label="Increase font size"
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-paper-100 text-ink-800 transition hover:border-ink-500 hover:bg-paper-200"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Colour, Align & CSV Column — Uniform h-9 Height */}
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-ink-700">
                            Colour
                          </label>
                          <div className="flex h-9 items-center gap-2 rounded-lg border border-paper-300 bg-white px-2">
                            <input
                              type="color"
                              value={selectedElement.color || "#141619"}
                              onChange={(e) =>
                                updateElement(selectedElement.id, { color: e.target.value })
                              }
                              className="h-5 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                            />
                            <span className="truncate font-mono text-[10px] font-medium text-ink-600">
                              {selectedElement.color}
                            </span>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-ink-700">
                            Align
                          </label>
                          <div className="relative">
                            <select
                              value={selectedElement.align || "center"}
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  align: e.target.value as "left" | "center" | "right",
                                })
                              }
                              className="h-9 w-full appearance-none rounded-lg border border-paper-300 bg-white pl-2.5 pr-8 text-xs font-medium text-ink-900 focus:border-signal-500 focus:outline-none"
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-500" />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-ink-700">
                            CSV Column
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. RunnerName"
                            value={selectedElement.csvColumn || ""}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { csvColumn: e.target.value })
                            }
                            className="h-9 w-full rounded-lg border border-paper-300 bg-white px-2.5 font-mono text-[11px] text-ink-900 focus:border-signal-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-paper-200 bg-paper-50 px-3 py-2 text-xs">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink-800">
                          <input
                            type="checkbox"
                            checked={selectedElement.shrinkToFit !== false}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { shrinkToFit: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-signal-500"
                          />
                          Shrink-to-Fit ({selectedElement.minFontSizePt || 6}–
                          {selectedElement.maxFontSizePt || 72}pt)
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink-800">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedElement.uppercase)}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { uppercase: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-signal-500"
                          />
                          UPPERCASE
                        </label>
                      </div>
                    </>
                  )}

                  {/* Constrained Position, Size & Rotation — Sliders + Precise +/- Steppers */}
                  <div className="space-y-3 border-t border-paper-200 pt-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {/* Width (%) */}
                      <div className="rounded-lg border border-paper-200 bg-paper-50/70 p-2.5">
                        <div className="mb-1.5 flex items-center justify-between">
                          <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-600">
                            Width
                          </label>
                          <span className="font-mono text-[11px] font-bold text-ink-950">
                            {Math.round(selectedElement.wPct)}%
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                wPct: clamp(Math.round(selectedElement.wPct) - 2, 10, 100),
                              })
                            }
                            aria-label="Decrease width"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-white text-ink-800 transition hover:border-forest-900 hover:bg-paper-100"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            value={Math.round(selectedElement.wPct)}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { wPct: Number(e.target.value) })
                            }
                            className="w-full accent-forest-900"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                wPct: clamp(Math.round(selectedElement.wPct) + 2, 10, 100),
                              })
                            }
                            aria-label="Increase width"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-white text-ink-800 transition hover:border-forest-900 hover:bg-paper-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Height (%) */}
                      <div className="rounded-lg border border-paper-200 bg-paper-50/70 p-2.5">
                        <div className="mb-1.5 flex items-center justify-between">
                          <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-600">
                            Height
                          </label>
                          <span className="font-mono text-[11px] font-bold text-ink-950">
                            {Math.round(selectedElement.hPct)}%
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                hPct: clamp(Math.round(selectedElement.hPct) - 2, 8, 100),
                              })
                            }
                            aria-label="Decrease height"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-white text-ink-800 transition hover:border-forest-900 hover:bg-paper-100"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="range"
                            min={8}
                            max={100}
                            value={Math.round(selectedElement.hPct)}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { hPct: Number(e.target.value) })
                            }
                            className="w-full accent-forest-900"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                hPct: clamp(Math.round(selectedElement.hPct) + 2, 8, 100),
                              })
                            }
                            aria-label="Increase height"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-white text-ink-800 transition hover:border-forest-900 hover:bg-paper-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Rotation (°) with +/- & quick Reset to 0° */}
                    <div className="rounded-lg border border-paper-200 bg-paper-50/70 p-2.5">
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-600">
                          <RotateCw className="h-3 w-3" /> Rotation
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-ink-950">
                            {selectedElement.rotationDeg || 0}°
                          </span>
                          {(selectedElement.rotationDeg || 0) !== 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateElement(selectedElement.id, { rotationDeg: 0 })
                              }
                              className="inline-flex items-center gap-0.5 rounded bg-paper-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-700 hover:bg-paper-300"
                              title="Reset rotation to 0°"
                            >
                              <RotateCcw className="h-2.5 w-2.5" /> 0°
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, {
                              rotationDeg: clamp((selectedElement.rotationDeg || 0) - 1, -45, 45),
                            })
                          }
                          aria-label="Rotate counter-clockwise"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-white text-ink-800 transition hover:border-forest-900 hover:bg-paper-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          value={selectedElement.rotationDeg || 0}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              rotationDeg: Number(e.target.value),
                            })
                          }
                          className="w-full accent-forest-900"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, {
                              rotationDeg: clamp((selectedElement.rotationDeg || 0) + 1, -45, 45),
                            })
                          }
                          aria-label="Rotate clockwise"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-paper-300 bg-white text-ink-800 transition hover:border-forest-900 hover:bg-paper-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-paper-200 bg-paper-100 p-4 text-xs text-ink-600">
                  Select any element on the canvas above to edit typography, colours, fitting rules,
                  or resize/rotate inside the locked printable zone.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

