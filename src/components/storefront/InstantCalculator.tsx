"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Sparkles, Check, Layers } from "lucide-react";
import { Product } from "@/lib/types";
import { calculateClientPrice, formatMoney } from "@/lib/pricingClient";

interface InstantCalculatorProps {
  products: Product[];
}

export function InstantCalculator({ products }: InstantCalculatorProps) {
  const [selectedSlug, setSelectedSlug] = useState(products[0]?.slug || "custom-vinyl-labels");
  const product = useMemo(
    () => products.find((p) => p.slug === selectedSlug) || products[0],
    [products, selectedSlug]
  );

  const [widthMm, setWidthMm] = useState<number>(product?.default_width_mm || 90);
  const [heightMm, setHeightMm] = useState<number>(product?.default_height_mm || 60);
  const [materialId, setMaterialId] = useState<string>(product?.materials?.[0]?.id || "");
  const [quantity, setQuantity] = useState<number>(100);

  function handleSelectProduct(slug: string) {
    setSelectedSlug(slug);
    const next = products.find((p) => p.slug === slug);
    if (next) {
      setWidthMm(next.default_width_mm);
      setHeightMm(next.default_height_mm);
      setMaterialId(next.materials?.[0]?.id || "");
      setQuantity(next.quantity_presets?.includes(100) ? 100 : next.quantity_presets?.[1] || 25);
    }
  }

  const pricing = useMemo(() => {
    if (!product) return null;
    return calculateClientPrice(product, {
      widthMm,
      heightMm,
      materialId,
      quantity,
    });
  }, [product, widthMm, heightMm, materialId, quantity]);

  if (!product || !pricing) return null;

  const configureHref = `/configure/${product.slug}?w=${pricing.widthMm}&h=${pricing.heightMm}&m=${pricing.materialId}&q=${pricing.quantity}`;

  return (
    <section
      id="calculator"
      className="border-y border-paper-300 bg-paper-200/50 py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-signal-500">
              <Calculator className="h-3.5 w-3.5" /> § 02 · LIVE INSTANT-PRICE CALCULATOR
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-ink-950 sm:text-4xl">
              No quote forms. No waiting. Live per-unit pricing.
            </h2>
          </div>
          <p className="max-w-md text-sm text-ink-600">
            Pricing recalculates instantaneously by area (mm²), material grade, and volume tier —
            with VAT-inclusive totals shown upfront.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="rounded-2xl border border-paper-300 bg-paper-50 p-5 shadow-card sm:p-7 lg:col-span-7">
            {/* Division / Product Switcher */}
            <div>
              <label className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                1. Choose Print Division & Product
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {products.map((p) => {
                  const active = p.slug === product.slug;
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => handleSelectProduct(p.slug)}
                      className={`rounded-lg border px-3 py-2.5 text-left transition-all ${
                        active
                          ? "border-forest-900 bg-forest-900 text-paper-50 shadow-sm"
                          : "border-paper-300 bg-paper-100/70 text-ink-800 hover:border-ink-400"
                      }`}
                    >
                      <div className="font-mono text-[10px] uppercase tracking-wider opacity-75">
                        {p.divisions?.short_name || "Division"}
                      </div>
                      <div className="mt-0.5 truncate text-xs font-semibold">{p.name}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Sizing (mm) */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                  2. Dynamic Size (mm) — Bounds: {product.min_width_mm}–{product.max_width_mm} ×{" "}
                  {product.min_height_mm}–{product.max_height_mm} mm
                </label>
                <span className="font-mono text-xs font-semibold text-forest-800">
                  {pricing.areaCm2} cm²
                </span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.size_presets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setWidthMm(preset.widthMm);
                      setHeightMm(preset.heightMm);
                    }}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                      widthMm === preset.widthMm && heightMm === preset.heightMm
                        ? "border-signal-500 bg-signal-100 text-signal-700 font-semibold"
                        : "border-paper-300 bg-paper-100 text-ink-700 hover:border-ink-400"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-xs text-ink-500">Width (mm)</span>
                  <input
                    type="number"
                    min={product.min_width_mm}
                    max={product.max_width_mm}
                    value={widthMm}
                    onChange={(e) => setWidthMm(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 font-mono text-sm font-semibold text-ink-950 focus:border-signal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <span className="text-xs text-ink-500">Height (mm)</span>
                  <input
                    type="number"
                    min={product.min_height_mm}
                    max={product.max_height_mm}
                    value={heightMm}
                    onChange={(e) => setHeightMm(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 font-mono text-sm font-semibold text-ink-950 focus:border-signal-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Material Grade */}
            <div className="mt-6">
              <label className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                3. Substrate / Material
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {product.materials.map((mat) => {
                  const active = mat.id === pricing.materialId;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => setMaterialId(mat.id)}
                      className={`flex items-start justify-between rounded-lg border p-3 text-left transition-all ${
                        active
                          ? "border-signal-500 bg-signal-100/50 ring-1 ring-signal-500"
                          : "border-paper-300 bg-white hover:border-ink-400"
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-ink-950">{mat.name}</div>
                        <div className="mt-0.5 text-xs text-ink-500">{mat.finish}</div>
                      </div>
                      <span className="rounded bg-paper-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-700">
                        {mat.multiplier === 1 ? "BASE" : `×${mat.multiplier}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Volume Discount Floor */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                  4. Quantity (Automatic Volume Breaks)
                </label>
                {pricing.discountPct > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-forest-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-forest-900">
                    <Sparkles className="h-3 w-3 text-signal-500" />
                    -{pricing.discountPct}% Volume Discount Active
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                {product.quantity_presets.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantity(q)}
                    className={`rounded-md border px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                      quantity === q
                        ? "border-forest-900 bg-forest-900 text-paper-50"
                        : "border-paper-300 bg-white text-ink-800 hover:border-ink-500"
                    }`}
                  >
                    {q.toLocaleString()}
                  </button>
                ))}
                <input
                  type="number"
                  min={product.min_quantity}
                  max={product.max_quantity}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  aria-label="Custom Quantity"
                  className="w-28 rounded-md border border-paper-300 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-ink-950 focus:border-signal-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Live Price Breakdown Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-forest-800 bg-forest-950 p-6 text-paper-50 shadow-elevated sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-forest-800 pb-4">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-paper-400">
                    INSTANT LIVE QUOTE
                  </span>
                  <h3 className="mt-0.5 font-display text-xl font-bold text-white">
                    {product.name}
                  </h3>
                </div>
                <Layers className="h-5 w-5 text-signal-500" />
              </div>

              {/* Spec summary pills */}
              <div className="mt-4 flex flex-wrap gap-2 font-mono text-xs text-paper-300">
                <span className="rounded bg-forest-900 px-2.5 py-1">
                  {pricing.widthMm} × {pricing.heightMm} mm
                </span>
                <span className="rounded bg-forest-900 px-2.5 py-1">
                  {pricing.materialCode}
                </span>
                <span className="rounded bg-forest-900 px-2.5 py-1">
                  {pricing.quantity.toLocaleString()} units
                </span>
                <span className="rounded bg-forest-900 px-2.5 py-1">
                  {product.dpi} DPI · {product.bleed_mm}mm bleed
                </span>
              </div>

              {/* Per-unit highlight */}
              <div className="mt-6 rounded-xl border border-forest-800 bg-forest-900/70 p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-mono uppercase text-paper-400">
                    Per Unit (ex VAT)
                  </span>
                  <span className="font-mono text-2xl font-bold text-white">
                    {formatMoney(pricing.unitPriceExVat)}
                  </span>
                </div>
                {pricing.discountSavingsExVat > 0 && (
                  <div className="mt-1 flex items-center justify-between text-xs font-mono text-emerald-300">
                    <span>Volume savings ({pricing.appliedTierLabel})</span>
                    <span>-{formatMoney(pricing.discountSavingsExVat)}</span>
                  </div>
                )}
                {pricing.nextTier && (
                  <button
                    type="button"
                    onClick={() => setQuantity(pricing.nextTier!.minQty)}
                    className="mt-2.5 w-full rounded-md border border-signal-500/40 bg-signal-500/15 px-3 py-1.5 text-left font-mono text-[11px] text-orange-200 transition hover:bg-signal-500/25"
                  >
                    Tip: Add {pricing.nextTier.unitsNeeded.toLocaleString()} units to unlock{" "}
                    <strong>-{pricing.nextTier.discountPct}% off</strong> →
                  </button>
                )}
              </div>

              {/* Volume tier table */}
              <div className="mt-5">
                <div className="font-mono text-[10px] uppercase tracking-widest text-paper-400">
                  Volume Discount Schedule
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {pricing.tierTable.map((t) => (
                    <button
                      key={t.minQty}
                      type="button"
                      onClick={() => setQuantity(t.minQty)}
                      className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 font-mono text-[11px] transition ${
                        t.active
                          ? "border-signal-500 bg-signal-500/20 text-white"
                          : "border-forest-800 bg-forest-900/40 text-paper-300 hover:border-forest-700"
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        {t.active && <Check className="h-3 w-3 text-signal-500" />}
                        {t.minQty}+
                      </span>
                      <span>
                        -{t.discountPct}% ({formatMoney(t.projectedUnitExVat)}/u)
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* VAT Breakdown */}
              <div className="mt-6 space-y-2 border-t border-forest-800 pt-4 font-mono text-sm">
                <div className="flex justify-between text-paper-300">
                  <span>Subtotal (ex VAT)</span>
                  <span>{formatMoney(pricing.subtotalExVat)}</span>
                </div>
                <div className="flex justify-between text-paper-300">
                  <span>VAT ({Math.round(pricing.vatRate * 100)}%)</span>
                  <span>{formatMoney(pricing.vatAmount)}</span>
                </div>
                <div className="flex items-baseline justify-between border-t border-forest-800 pt-3">
                  <span className="font-display text-base font-bold text-white">
                    Total (VAT Inclusive)
                  </span>
                  <span className="font-mono text-2xl font-bold text-signal-500">
                    {formatMoney(pricing.totalIncVat)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <Link
                href={configureHref}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-signal-500 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-signal-600"
              >
                Open in Design Studio & Proof
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="mt-2.5 text-center font-mono text-[11px] text-paper-400">
                No subscription · Pay per order · Xero-ready tax invoice included
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

