"use client";

import React from "react";
import Link from "next/link";
import {
  Tag,
  Hash,
  Bike,
  Stamp,
  Trophy,
  Scissors,
  ArrowUpRight,
  Layers,
} from "lucide-react";
import { Division, Product } from "@/lib/types";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Tag,
  Hash,
  Bike,
  Stamp,
  Trophy,
  Scissors,
};

interface ProductHubProps {
  divisions: Division[];
  products: Product[];
}

export function ProductHub({ divisions, products }: ProductHubProps) {
  return (
    <section id="divisions" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-signal-500">
            § 01 · SIX PRINT DIVISIONS
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">
            One platform. Six equal-weight divisions.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-600 sm:text-base">
            Every product below is parameter-driven — configure exact millimeter dimensions,
            materials, orientation, and quantity with zero SKU bloat.
          </p>
        </div>
        <Link
          href="/#calculator"
          className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-forest-900 hover:text-signal-500"
        >
          Compare live unit rates <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Equal-weight 6-tile grid (§12 required surface) */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {divisions.map((div, index) => {
          const Icon = ICON_MAP[div.icon_key] || Layers;
          const matchedProduct =
            div.products?.[0] ||
            products.find((p) => p.division_id === div.id || p.divisions?.slug === div.slug);
          const href = matchedProduct
            ? `/configure/${matchedProduct.slug}`
            : `/configure/custom-vinyl-labels`;

          return (
            <Link
              key={div.id}
              href={href}
              className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-paper-300 bg-paper-50 p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-ink-900 hover:shadow-elevated"
            >
              {/* Top accent bar */}
              <div
                className="absolute inset-x-0 top-0 h-1 transition-all group-hover:h-1.5"
                style={{ backgroundColor: div.accent_hex || "#D9532F" }}
              />

              <div>
                <div className="flex items-start justify-between">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-paper-200 bg-paper-100 text-ink-900 transition-colors group-hover:bg-forest-900 group-hover:text-paper-50"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-ink-400">
                    0{index + 1}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-xl font-bold text-ink-950 group-hover:text-signal-600">
                  {div.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-600">
                  {div.tagline}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(div.hero_specs || []).slice(0, 3).map((spec) => (
                    <span
                      key={spec}
                      className="rounded border border-paper-300 bg-paper-100 px-2 py-0.5 font-mono text-[11px] text-ink-700"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-paper-200 pt-4">
                <span className="font-mono text-xs text-ink-500">
                  {matchedProduct?.supports_csv_merge
                    ? "CSV MERGE ENABLED"
                    : `${matchedProduct?.dpi || 300} DPI PRODUCTION`}
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-signal-600 transition-transform group-hover:translate-x-0.5">
                  Configure & Design
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

