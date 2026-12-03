"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  Printer,
  RefreshCw,
  Sliders,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Division, GalleryItem, Product } from "@/lib/types";
import {
  FALLBACK_DIVISIONS,
  FALLBACK_GALLERY,
  FALLBACK_PRODUCTS,
} from "@/lib/fallbackCatalog";
import { ProductHub } from "@/components/storefront/ProductHub";
import { InstantCalculator } from "@/components/storefront/InstantCalculator";
import { WorkGallery } from "@/components/storefront/WorkGallery";

export default function HomePage() {
  const [divisions, setDivisions] = useState<Division[]>(FALLBACK_DIVISIONS);
  const [products, setProducts] = useState<Product[]>(FALLBACK_PRODUCTS);
  const [gallery, setGallery] = useState<GalleryItem[]>(FALLBACK_GALLERY);

  useEffect(() => {
    let mounted = true;
    async function loadCatalog() {
      try {
        const [divRes, prodRes, galRes] = await Promise.all([
          apiFetch<{ divisions: Division[] }>("/api/v1/divisions"),
          apiFetch<{ products: Product[] }>("/api/v1/products"),
          apiFetch<{ items: GalleryItem[] }>("/api/v1/gallery"),
        ]);
        if (!mounted) return;
        if (divRes.divisions?.length) setDivisions(divRes.divisions);
        if (prodRes.products?.length) setProducts(prodRes.products);
        if (galRes.items?.length) setGallery(galRes.items);
      } catch {
        // Fallback catalog remains rendered cleanly if API/Supabase env not yet configured
      }
    }
    loadCatalog();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div>
      {/* Boutique-Industrial Hero */}
      <section className="relative overflow-hidden border-b border-paper-300 bg-forest-950 text-paper-50">
        <div className="pointer-events-none absolute inset-0 opacity-15 bg-drafting-grid" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-forest-700 bg-forest-900/90 px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-paper-200">
                <span className="h-2 w-2 rounded-full bg-signal-500" />
                6 Print Divisions · 1 Owned Production Platform
              </div>

              <h1 className="mt-6 font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Configure, proof inside the lines, and ship{" "}
                <span className="text-signal-500">press-ready files.</span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-paper-300 sm:text-lg">
                ForgePress combines a modern transactional storefront with a real server-side
                print-file engine: dynamic mm sizing, instant volume pricing, constrained
                web-to-print editing, versioned proof approval gates, and automated per-row CSV
                variable-data output.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/configure/tyvek-race-bibs"
                  className="inline-flex items-center gap-2 rounded-lg bg-signal-500 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-signal-600"
                >
                  Launch Design Studio
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/#calculator"
                  className="inline-flex items-center gap-2 rounded-lg border border-forest-700 bg-forest-900/80 px-6 py-3.5 text-sm font-semibold text-paper-100 transition hover:border-paper-300 hover:bg-forest-800"
                >
                  Instant Price Calculator
                </Link>
              </div>

              {/* Key Proof Points */}
              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-forest-800 pt-6">
                <div>
                  <div className="font-mono text-2xl font-bold text-white sm:text-3xl">06</div>
                  <div className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-paper-400">
                    Print Divisions
                  </div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-white sm:text-3xl">300 DPI</div>
                  <div className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-paper-400">
                    Server PDF & PNG
                  </div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-signal-500 sm:text-3xl">
                    1-Click
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-paper-400">
                    Saved Reorder
                  </div>
                </div>
              </div>
            </div>

            {/* Technical Production Spec Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-forest-800 bg-forest-900/75 p-6 shadow-elevated backdrop-blur">
                <div className="flex items-center justify-between border-b border-forest-800 pb-3">
                  <span className="font-mono text-xs font-semibold uppercase tracking-widest text-paper-300">
                    PRODUCTION PIPELINE SPEC
                  </span>
                  <span className="rounded bg-signal-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-orange-300">
                    SERVER-SIDE ENGINE
                  </span>
                </div>

                <ul className="mt-4 space-y-3.5 text-sm">
                  <li className="flex items-start gap-3">
                    <Sliders className="mt-0.5 h-4 w-4 shrink-0 text-signal-500" />
                    <div>
                      <div className="font-semibold text-white">Parameter-Driven Products</div>
                      <p className="text-xs text-paper-400">
                        Dynamic mm dimensions, substrates & auto volume breaks — zero SKU bloat.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-signal-500" />
                    <div>
                      <div className="font-semibold text-white">Versioned Proofs & Approval Gate</div>
                      <p className="text-xs text-paper-400">
                        Immutable v1/v2 audit logs. Print files unlock only after customer approval.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-signal-500" />
                    <div>
                      <div className="font-semibold text-white">CSV Variable-Data Merge</div>
                      <p className="text-xs text-paper-400">
                        One 300 DPI file per row with shrink-to-fit tracking & min/max font limits.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-signal-500" />
                    <div>
                      <div className="font-semibold text-white">Saved Designs & 1-Click Reorder</div>
                      <p className="text-xs text-paper-400">
                        Approved artwork stays linked to your account for instant repeat orders.
                      </p>
                    </div>
                  </li>
                </ul>

                <div className="mt-5 rounded-lg border border-forest-800 bg-forest-950/90 p-3 font-mono text-[11px] text-paper-300">
                  <div className="text-paper-400">OUTPUT DIRECTORY CONVENTION</div>
                  <div className="mt-1 truncate text-emerald-300">
                    FP-2026-1001_tyvek-race-bibs_2026-12-02_Output/
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1. Equal-Weight 6-Division Product Hub (§12) */}
      <ProductHub divisions={divisions} products={products} />

      {/* 2. Live Instant-Price Calculator (§05, §12) */}
      <InstantCalculator products={products} />

      {/* 3. Real-Work Gallery organised by Product Family (§12) */}
      <WorkGallery items={gallery} divisions={divisions} compact />

      {/* 4. 6-Stage Production Pipeline Strip (§11) */}
      <section className="border-t border-paper-300 bg-paper-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-signal-500">
              ONE QUEUE · QUOTE TO DONE
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink-950 sm:text-3xl">
              Every job tracked across six transparent production stages
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { stage: "QUOTE", desc: "Instant live spec & saved price" },
              { stage: "ORDER", desc: "VAT-inclusive checkout captured" },
              { stage: "ARTWORK", desc: "Constrained designer or file upload" },
              { stage: "PROOF", desc: "Versioned v1/v2 approval gate" },
              { stage: "PRODUCTION", desc: "300 DPI PDF/PNG & CSV unlocked" },
              { stage: "COMPLETED", desc: "Dispatched & archived for reorder" },
            ].map((item, idx) => (
              <div
                key={item.stage}
                className="rounded-xl border border-paper-300 bg-paper-100 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-signal-600">
                    0{idx + 1}
                  </span>
                  {idx === 5 ? (
                    <CheckCircle2 className="h-4 w-4 text-forest-700" />
                  ) : (
                    <Printer className="h-3.5 w-3.5 text-ink-400" />
                  )}
                </div>
                <div className="mt-2 font-mono text-xs font-bold tracking-wider text-ink-950">
                  {item.stage}
                </div>
                <p className="mt-1 text-xs text-ink-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

