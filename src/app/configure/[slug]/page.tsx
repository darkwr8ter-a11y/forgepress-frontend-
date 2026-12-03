"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  CreditCard,
  FileText,
  Layers,
  Sparkles,
  AlertCircle,
  ChevronDown,
  Minus,
  Plus,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { FALLBACK_PRODUCTS } from "@/lib/fallbackCatalog";
import {
  DesignDocument,
  OrderRecord,
  Product,
  ProductTemplate,
} from "@/lib/types";
import { calculateClientPrice, formatMoney } from "@/lib/pricingClient";
import { evaluatePreflight, renderDesignPreviewSvg } from "@/lib/designerUtils";
import {
  CsvMergeState,
  PrintDesigner,
  UploadedArtworkState,
} from "@/components/designer/PrintDesigner";
import { CheckoutModal } from "@/components/designer/CheckoutModal";

function buildInitialDesign(product: Product, template?: ProductTemplate): DesignDocument {
  if (template) {
    return {
      templateId: template.id,
      backgroundColor: template.canvas_config.backgroundColor || "#FFFFFF",
      accentColor: template.canvas_config.accentColor || "#1A302A",
      shape: template.canvas_config.shape || "rect",
      cornerRadiusMm: template.canvas_config.cornerRadiusMm || 4,
      widthMm: product.default_width_mm,
      heightMm: product.default_height_mm,
      bleedMm: product.bleed_mm,
      safeMarginMm: product.safe_margin_mm,
      elements: (template.placeholders || []).map((p) => ({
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
      })),
    };
  }

  return {
    templateId: null,
    backgroundColor: "#F6F4EF",
    accentColor: "#1A302A",
    shape: "rounded",
    widthMm: product.default_width_mm,
    heightMm: product.default_height_mm,
    bleedMm: product.bleed_mm,
    safeMarginMm: product.safe_margin_mm,
    elements: [
      {
        id: "headline",
        type: "text",
        label: "Headline",
        text: product.name.toUpperCase(),
        xPct: 8,
        yPct: 30,
        wPct: 84,
        hPct: 26,
        fontFamily: "Space Grotesk",
        fontSizePt: 22,
        minFontSizePt: 10,
        maxFontSizePt: 40,
        trackingEm: 0.04,
        minTrackingEm: -0.03,
        shrinkToFit: true,
        align: "center",
        color: "#141619",
        bold: true,
        uppercase: true,
      },
      {
        id: "subline",
        type: "text",
        label: "Subtitle / Spec",
        text: "FORGEPRESS STUDIO · EDITION 2026",
        xPct: 8,
        yPct: 62,
        wPct: 84,
        hPct: 14,
        fontFamily: "JetBrains Mono",
        fontSizePt: 10,
        minFontSizePt: 6,
        maxFontSizePt: 18,
        trackingEm: 0.08,
        minTrackingEm: 0,
        shrinkToFit: true,
        align: "center",
        color: "#D9532F",
        bold: true,
        uppercase: true,
      },
    ],
  };
}

export default function ConfigureProductPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const slug = String(params?.slug || "custom-vinyl-labels");

  const fallbackProd =
    FALLBACK_PRODUCTS.find((p) => p.slug === slug) || FALLBACK_PRODUCTS[0];

  const [product, setProduct] = useState<Product>(fallbackProd);
  const [allProducts, setAllProducts] = useState<Product[]>(FALLBACK_PRODUCTS);
  const [widthMm, setWidthMm] = useState<number>(
    Number(searchParams.get("w")) || fallbackProd.default_width_mm
  );
  const [heightMm, setHeightMm] = useState<number>(
    Number(searchParams.get("h")) || fallbackProd.default_height_mm
  );
  const [materialId, setMaterialId] = useState<string>(
    searchParams.get("m") || fallbackProd.materials[0]?.id || ""
  );
  const [orientation, setOrientation] = useState<"landscape" | "portrait" | "square">(
    "landscape"
  );
  const [quantity, setQuantity] = useState<number>(
    Number(searchParams.get("q")) ||
      (fallbackProd.quantity_presets.includes(100) ? 100 : fallbackProd.quantity_presets[0] || 25)
  );
  const [designName, setDesignName] = useState("");
  const [designMode, setDesignMode] = useState<"designer" | "upload">("designer");
  const [design, setDesign] = useState<DesignDocument>(() =>
    buildInitialDesign(fallbackProd)
  );
  const [uploadedArtwork, setUploadedArtwork] = useState<UploadedArtworkState>({
    storagePath: null,
    fileName: null,
    fileMime: null,
    previewUrl: null,
  });
  const [csvState, setCsvState] = useState<CsvMergeState>({
    filePath: null,
    fileName: null,
    headers: [],
    rows: [],
  });

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [{ product: liveProd }, { products: prodList }] = await Promise.all([
          apiFetch<{ product: Product }>(`/api/v1/products/${slug}`),
          apiFetch<{ products: Product[] }>("/api/v1/products"),
        ]);
        if (!mounted) return;
        setProduct(liveProd);
        if (prodList?.length) setAllProducts(prodList);
        const w = Number(searchParams.get("w")) || liveProd.default_width_mm;
        const h = Number(searchParams.get("h")) || liveProd.default_height_mm;
        const m = searchParams.get("m") || liveProd.materials[0]?.id || "";
        const q =
          Number(searchParams.get("q")) ||
          (liveProd.quantity_presets.includes(100) ? 100 : liveProd.quantity_presets[0] || 25);
        setWidthMm(w);
        setHeightMm(h);
        setMaterialId(m);
        setQuantity(q);
        setDesign({
          ...buildInitialDesign(liveProd, liveProd.templates?.[0]),
          widthMm: w,
          heightMm: h,
        });
      } catch {
        // Fallback product remains active
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [slug, searchParams]);

  // Keep design mm dimensions synchronized with configurator
  useEffect(() => {
    setDesign((prev) => ({
      ...prev,
      widthMm,
      heightMm,
      bleedMm: product.bleed_mm,
      safeMarginMm: product.safe_margin_mm,
    }));
  }, [widthMm, heightMm, product.bleed_mm, product.safe_margin_mm]);

  function handleOrientationChange(next: "landscape" | "portrait" | "square") {
    setOrientation(next);
    if (next === "square") {
      const side = Math.min(widthMm, product.max_height_mm, product.max_width_mm);
      setWidthMm(side);
      setHeightMm(side);
    } else if (next === "portrait" && widthMm > heightMm) {
      setWidthMm(Math.min(heightMm, product.max_width_mm));
      setHeightMm(Math.min(widthMm, product.max_height_mm));
    } else if (next === "landscape" && heightMm > widthMm) {
      setWidthMm(Math.min(heightMm, product.max_width_mm));
      setHeightMm(Math.min(widthMm, product.max_height_mm));
    }
  }

  const pricing = useMemo(
    () =>
      calculateClientPrice(product, {
        widthMm,
        heightMm,
        materialId,
        quantity,
      }),
    [product, widthMm, heightMm, materialId, quantity]
  );

  const preflight = useMemo(
    () =>
      evaluatePreflight(
        designMode,
        design,
        uploadedArtwork.fileName,
        product.dpi,
        product.bleed_mm
      ),
    [designMode, design, uploadedArtwork.fileName, product.dpi, product.bleed_mm]
  );

  async function handleSaveDesignOnly() {
    setFeedback(null);
    if (!user) {
      router.push("/login");
      return;
    }
    setSubmitting(true);
    try {
      const previewSvg =
        designMode === "designer" ? renderDesignPreviewSvg(design, csvState.rows[0]) : null;
      await apiFetch(
        "/api/v1/designs",
        {
          method: "POST",
          body: JSON.stringify({
            productId: product.id,
            templateId: design.templateId || null,
            name:
              designName.trim() ||
              `${product.name} (${pricing.widthMm}×${pricing.heightMm}mm)`,
            configuration: {
              widthMm: pricing.widthMm,
              heightMm: pricing.heightMm,
              materialId: pricing.materialId,
              materialName: pricing.materialName,
              materialCode: pricing.materialCode,
              orientation,
              quantity: pricing.quantity,
              bleedMm: product.bleed_mm,
              safeMarginMm: product.safe_margin_mm,
              dpi: product.dpi,
            },
            designMode,
            designJson: designMode === "designer" ? design : null,
            uploadedFilePath: uploadedArtwork.storagePath,
            uploadedFileName: uploadedArtwork.fileName,
            uploadedFileMime: uploadedArtwork.fileMime,
            previewSvg,
            preflightScore: preflight.score,
            preflightChecks: preflight.checks,
          }),
        },
        true
      );
      setFeedback({
        type: "ok",
        text: "Design saved to your account! Reuse or reorder anytime from your Dashboard.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Could not save design.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateOrder(mode: "quote" | "checkout") {
    setFeedback(null);
    if (!user) {
      router.push("/login");
      return;
    }
    if (designMode === "upload" && !uploadedArtwork.fileName) {
      setFeedback({
        type: "err",
        text: "Please upload your artwork file (PDF, SVG, AI, PNG) or switch to the In-Browser Designer.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const previewSvg =
        designMode === "designer" ? renderDesignPreviewSvg(design, csvState.rows[0]) : null;

      const res = await apiFetch<{
        order: OrderRecord;
        stripeCheckoutUrl: string | null;
        requiresSimulatedPayment: boolean;
      }>(
        "/api/v1/orders",
        {
          method: "POST",
          body: JSON.stringify({
            productId: product.id,
            mode,
            configuration: {
              widthMm: pricing.widthMm,
              heightMm: pricing.heightMm,
              materialId: pricing.materialId,
              orientation,
              quantity: pricing.quantity,
            },
            designMode,
            designName:
              designName.trim() ||
              `${product.name} (${pricing.widthMm}×${pricing.heightMm}mm)`,
            templateId: design.templateId || null,
            designJson: designMode === "designer" ? design : null,
            uploadedFilePath: uploadedArtwork.storagePath,
            uploadedFileName: uploadedArtwork.fileName,
            uploadedFileMime: uploadedArtwork.fileMime,
            previewSvg,
            preflightScore: preflight.score,
            preflightChecks: preflight.checks,
            saveDesign: true,
            csvFilePath: csvState.filePath,
            csvHeaders: csvState.headers,
            csvRows: csvState.rows,
          }),
        },
        true
      );

      if (mode === "quote") {
        setFeedback({
          type: "ok",
          text: `Quote ${res.order.order_number} saved! Redirecting to your dashboard...`,
        });
        setTimeout(() => router.push("/dashboard"), 900);
        return;
      }

      if (res.stripeCheckoutUrl) {
        window.location.href = res.stripeCheckoutUrl;
        return;
      }

      setCheckoutOrder(res.order);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Order submission failed.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb & Division Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-paper-300 pb-5">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-500 hover:text-signal-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Six Divisions
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-ink-950 sm:text-3xl">
              {product.name}
            </h1>
            <span className="rounded-full bg-forest-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-forest-900">
              {product.divisions?.name || "Print Division"}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-600">{product.subtitle}</p>
        </div>

        {/* Quick switch between all 6 division products */}
        <div className="flex flex-wrap gap-1.5">
          {allProducts.map((p) => (
            <Link
              key={p.slug}
              href={`/configure/${p.slug}`}
              className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                p.slug === product.slug
                  ? "border-forest-900 bg-forest-900 text-paper-50"
                  : "border-paper-300 bg-paper-50 text-ink-700 hover:border-ink-500"
              }`}
            >
              {p.divisions?.short_name || p.name}
            </Link>
          ))}
        </div>
      </div>

      {/* Main 2-row studio layout: Config + Pricing top bar, then Designer below */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Parameter Configuration Panel */}
        <div className="rounded-2xl border border-paper-300 bg-paper-50 p-5 shadow-card lg:col-span-8">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-signal-600">
              STEP 1 · PARAMETER-DRIVEN CONFIGURATION
            </span>
            <span className="font-mono text-[11px] text-ink-500">
              {product.dpi} DPI · {product.bleed_mm}mm Bleed · Lead {product.lead_time_days}d
            </span>
          </div>

          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {/* Dimensions & Presets */}
            <div>
              <label className="text-xs font-semibold text-ink-800">
                Size (mm) — Dynamic Range: {product.min_width_mm}–{product.max_width_mm} ×{" "}
                {product.min_height_mm}–{product.max_height_mm}
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.size_presets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setWidthMm(preset.widthMm);
                      setHeightMm(preset.heightMm);
                    }}
                    className={`rounded border px-2 py-1 font-mono text-[11px] ${
                      widthMm === preset.widthMm && heightMm === preset.heightMm
                        ? "border-signal-500 bg-signal-100 font-semibold text-signal-700"
                        : "border-paper-300 bg-white text-ink-700"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                    Width (mm)
                  </span>
                  <div className="flex h-10 items-center overflow-hidden rounded-lg border border-paper-300 bg-white focus-within:border-signal-500">
                    <button
                      type="button"
                      onClick={() =>
                        setWidthMm((v) => Math.max(product.min_width_mm, v - 5))
                      }
                      aria-label="Decrease width mm"
                      className="flex h-full w-8 shrink-0 items-center justify-center border-r border-paper-200 bg-paper-50 text-ink-700 hover:bg-paper-200"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={product.min_width_mm}
                      max={product.max_width_mm}
                      value={widthMm}
                      onChange={(e) => setWidthMm(Number(e.target.value))}
                      className="h-full w-full min-w-0 bg-transparent px-1.5 text-center font-mono text-sm font-semibold text-ink-950 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setWidthMm((v) => Math.min(product.max_width_mm, v + 5))
                      }
                      aria-label="Increase width mm"
                      className="flex h-full w-8 shrink-0 items-center justify-center border-l border-paper-200 bg-paper-50 text-ink-700 hover:bg-paper-200"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                    Height (mm)
                  </span>
                  <div className="flex h-10 items-center overflow-hidden rounded-lg border border-paper-300 bg-white focus-within:border-signal-500">
                    <button
                      type="button"
                      onClick={() =>
                        setHeightMm((v) => Math.max(product.min_height_mm, v - 5))
                      }
                      aria-label="Decrease height mm"
                      className="flex h-full w-8 shrink-0 items-center justify-center border-r border-paper-200 bg-paper-50 text-ink-700 hover:bg-paper-200"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={product.min_height_mm}
                      max={product.max_height_mm}
                      value={heightMm}
                      onChange={(e) => setHeightMm(Number(e.target.value))}
                      className="h-full w-full min-w-0 bg-transparent px-1.5 text-center font-mono text-sm font-semibold text-ink-950 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHeightMm((v) => Math.min(product.max_height_mm, v + 5))
                      }
                      aria-label="Increase height mm"
                      className="flex h-full w-8 shrink-0 items-center justify-center border-l border-paper-200 bg-paper-50 text-ink-700 hover:bg-paper-200"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                    Orientation
                  </span>
                  <div className="relative">
                    <select
                      value={orientation}
                      onChange={(e) =>
                        handleOrientationChange(
                          e.target.value as "landscape" | "portrait" | "square"
                        )
                      }
                      className="h-10 w-full appearance-none rounded-lg border border-paper-300 bg-white pl-3 pr-9 font-mono text-xs font-semibold capitalize text-ink-950 focus:border-signal-500 focus:outline-none"
                    >
                      {product.orientations.map((o) => (
                        <option key={o} value={o}>
                          {o.charAt(0).toUpperCase() + o.slice(1)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                  </div>
                </div>
              </div>
            </div>

            {/* Material & Quantity */}
            <div className="flex flex-col justify-between space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-800">
                  Material Substrate
                </label>
                <div className="relative">
                  <select
                    value={pricing.materialId}
                    onChange={(e) => setMaterialId(e.target.value)}
                    className="h-10 w-full appearance-none rounded-lg border border-paper-300 bg-white pl-3 pr-9 text-sm font-medium text-ink-950 focus:border-signal-500 focus:outline-none"
                  >
                    {product.materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.finish}) {m.multiplier > 1 ? `· ×${m.multiplier}` : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-ink-800">Quantity</label>
                  {pricing.discountPct > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-emerald-700">
                      -{pricing.discountPct}% Volume Tier Applied
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {product.quantity_presets.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuantity(q)}
                      className={`h-8 rounded-md border px-2.5 font-mono text-xs font-semibold transition ${
                        quantity === q
                          ? "border-forest-900 bg-forest-900 text-paper-50"
                          : "border-paper-300 bg-white text-ink-800 hover:border-ink-500"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                  <div className="flex h-8 items-center overflow-hidden rounded-md border border-paper-300 bg-white focus-within:border-signal-500">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.max(product.min_quantity, q - (q >= 100 ? 25 : 1)))
                      }
                      aria-label="Decrease quantity"
                      className="flex h-full w-7 items-center justify-center border-r border-paper-200 bg-paper-50 text-ink-700 hover:bg-paper-200"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <input
                      type="number"
                      min={product.min_quantity}
                      max={product.max_quantity}
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="h-full w-16 bg-transparent px-1 text-center font-mono text-xs font-semibold text-ink-950 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(product.max_quantity, q + (q >= 100 ? 25 : 1)))
                      }
                      aria-label="Increase quantity"
                      className="flex h-full w-7 items-center justify-center border-l border-paper-200 bg-paper-50 text-ink-700 hover:bg-paper-200"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 border-t border-paper-200 pt-3">
            <label className="text-xs font-semibold text-ink-700">
              Design / Job Reference Name (saved to your account for 1-click reorder)
            </label>
            <input
              type="text"
              value={designName}
              onChange={(e) => setDesignName(e.target.value)}
              placeholder={`e.g. ${product.name} — Spring 2026 Run`}
              className="mt-1 w-full rounded-md border border-paper-300 bg-white px-3 py-2 text-sm text-ink-950 focus:border-signal-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Sticky Live Pricing & Order Actions */}
        <div className="flex flex-col justify-between rounded-2xl border border-forest-800 bg-forest-950 p-5 text-paper-50 shadow-elevated lg:col-span-4">
          <div>
            <div className="flex items-center justify-between border-b border-forest-800 pb-3">
              <span className="font-mono text-[11px] uppercase tracking-widest text-paper-400">
                LIVE ORDER TOTAL
              </span>
              <Layers className="h-4 w-4 text-signal-500" />
            </div>

            <div className="mt-3 space-y-1.5 font-mono text-xs">
              <div className="flex justify-between text-paper-300">
                <span>Unit Price (ex VAT)</span>
                <span className="font-bold text-white">
                  {formatMoney(pricing.unitPriceExVat)}
                </span>
              </div>
              <div className="flex justify-between text-paper-300">
                <span>Subtotal (ex VAT)</span>
                <span>{formatMoney(pricing.subtotalExVat)}</span>
              </div>
              {pricing.discountSavingsExVat > 0 && (
                <div className="flex justify-between text-emerald-300">
                  <span>Volume Discount (-{pricing.discountPct}%)</span>
                  <span>-{formatMoney(pricing.discountSavingsExVat)}</span>
                </div>
              )}
              <div className="flex justify-between text-paper-300">
                <span>VAT ({Math.round(pricing.vatRate * 100)}%)</span>
                <span>{formatMoney(pricing.vatAmount)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-forest-800 pt-2.5">
                <span className="font-display text-sm font-bold text-white">Total (inc VAT)</span>
                <span className="font-mono text-2xl font-bold text-signal-500">
                  {formatMoney(pricing.totalIncVat)}
                </span>
              </div>
            </div>

            {csvState.rows.length > 0 && (
              <div className="mt-3 rounded-lg border border-emerald-700/60 bg-emerald-950/60 px-3 py-2 font-mono text-[11px] text-emerald-200">
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-signal-500" />
                CSV Merge attached: {csvState.rows.length} individual files will generate upon proof
                approval.
              </div>
            )}
          </div>

          <div className="mt-5 space-y-2">
            {feedback && (
              <div
                className={`flex items-start gap-1.5 rounded-lg p-2.5 text-xs ${
                  feedback.type === "ok"
                    ? "bg-emerald-900/80 text-emerald-100"
                    : "bg-red-900/80 text-red-100"
                }`}
              >
                {feedback.type === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleCreateOrder("checkout")}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-signal-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-signal-600 disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4" />
              {user
                ? submitting
                  ? "Creating Order..."
                  : "Checkout & Submit Proof v1"
                : "Sign In to Checkout"}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleCreateOrder("quote")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-forest-700 bg-forest-900 px-3 py-2 text-xs font-semibold text-paper-100 hover:bg-forest-800"
              >
                <FileText className="h-3.5 w-3.5" />
                Save Quote
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSaveDesignOnly}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-forest-700 bg-forest-900 px-3 py-2 text-xs font-semibold text-paper-100 hover:bg-forest-800"
              >
                <Bookmark className="h-3.5 w-3.5" />
                Save Design
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: Constrained Web-to-Print Designer + Upload + CSV Merge */}
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-signal-600">
            STEP 2 · DESIGN INSIDE THE LINES (OR UPLOAD FINISHED ARTWORK / CSV)
          </span>
        </div>

        <PrintDesigner
          product={product}
          templates={product.templates || []}
          designMode={designMode}
          onDesignModeChange={setDesignMode}
          design={design}
          onDesignChange={setDesign}
          uploadedArtwork={uploadedArtwork}
          onUploadedArtworkChange={setUploadedArtwork}
          csvState={csvState}
          onCsvStateChange={setCsvState}
          preflightScore={preflight.score}
          preflightChecks={preflight.checks}
          isSignedIn={Boolean(user)}
        />
      </div>

      {/* Transactional Checkout Modal */}
      <CheckoutModal
        open={Boolean(checkoutOrder)}
        order={checkoutOrder}
        pricing={pricing}
        productName={product.name}
        onClose={() => setCheckoutOrder(null)}
        onPaid={() => {
          setCheckoutOrder(null);
          router.push("/dashboard?checkout=success");
        }}
      />
    </div>
  );
}

