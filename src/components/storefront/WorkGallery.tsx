"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Division, GalleryItem } from "@/lib/types";

interface WorkGalleryProps {
  items: GalleryItem[];
  divisions: Division[];
  compact?: boolean;
}

export function WorkGallery({ items, divisions, compact = false }: WorkGalleryProps) {
  const [activeDivision, setActiveDivision] = useState<string>("all");

  const filtered = useMemo(() => {
    const base =
      activeDivision === "all"
        ? items
        : items.filter((item) => item.divisions?.slug === activeDivision);
    return compact ? base.slice(0, 6) : base;
  }, [items, activeDivision, compact]);

  return (
    <section id="gallery" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-signal-500">
            <Sparkles className="h-3.5 w-3.5" /> § 03 · REAL-WORK GALLERY
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold text-ink-950 sm:text-4xl">
            Production runs shipped across all six divisions.
          </h2>
        </div>
        {compact && (
          <Link
            href="/gallery"
            className="inline-flex items-center gap-1 font-mono text-xs font-semibold uppercase tracking-wider text-forest-900 hover:text-signal-500"
          >
            View full gallery <ArrowUpRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {/* Division Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveDivision("all")}
          className={`rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-colors ${
            activeDivision === "all"
              ? "border-forest-900 bg-forest-900 text-paper-50"
              : "border-paper-300 bg-paper-50 text-ink-700 hover:border-ink-500"
          }`}
        >
          All Divisions ({items.length})
        </button>
        {divisions.map((div) => (
          <button
            key={div.slug}
            type="button"
            onClick={() => setActiveDivision(div.slug)}
            className={`rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-colors ${
              activeDivision === div.slug
                ? "border-signal-500 bg-signal-500 text-white"
                : "border-paper-300 bg-paper-50 text-ink-700 hover:border-ink-500"
            }`}
          >
            {div.short_name}
          </button>
        ))}
      </div>

      {/* Real-work specimen cards */}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const vis = item.visual_config || {};
          const slug = item.products?.slug || "custom-vinyl-labels";
          return (
            <div
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-paper-300 bg-paper-50 shadow-card transition-all hover:border-ink-500 hover:shadow-elevated"
            >
              {/* Crisp Industrial Specimen Preview */}
              <div className="relative flex h-48 items-center justify-center overflow-hidden bg-drafting-grid p-6">
                <div
                  className="relative flex h-32 w-52 flex-col items-center justify-center rounded-md border px-4 text-center shadow-md transition-transform duration-300 group-hover:scale-[1.03]"
                  style={{
                    backgroundColor: vis.bg || "#FFFFFF",
                    color: vis.fg || "#141619",
                    borderColor: vis.accent || "#1A302A",
                  }}
                >
                  {/* Tiny crop mark corners */}
                  <span className="absolute -left-2 -top-2 h-2 w-2 border-l border-t border-ink-400" />
                  <span className="absolute -right-2 -top-2 h-2 w-2 border-r border-t border-ink-400" />
                  <span className="absolute -bottom-2 -left-2 h-2 w-2 border-b border-l border-ink-400" />
                  <span className="absolute -bottom-2 -right-2 h-2 w-2 border-b border-r border-ink-400" />

                  <span
                    className="font-mono text-[9px] font-bold uppercase tracking-[0.2em]"
                    style={{ color: vis.accent || "#D9532F" }}
                  >
                    {item.divisions?.short_name || "PRINTWORK"}
                  </span>
                  <span className="mt-1 font-display text-lg font-bold tracking-tight">
                    {vis.headline || item.title}
                  </span>
                  <span className="mt-1 font-mono text-[10px] opacity-75">
                    {vis.sub || item.dimensions_label}
                  </span>
                </div>

                <span className="absolute right-3 top-3 rounded bg-paper-50/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-700 backdrop-blur-sm">
                  {item.dimensions_label}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-signal-600">
                      {item.divisions?.name}
                    </span>
                    <span className="font-mono text-[11px] text-ink-500">
                      {item.quantity_label}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-ink-950">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-ink-500">Client: {item.client_type}</p>
                  <p className="mt-2 text-sm text-ink-700">{item.specs_summary}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-paper-200 pt-3">
                  <span className="font-mono text-[11px] text-ink-500">{item.material_label}</span>
                  <Link
                    href={`/configure/${slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-forest-900 hover:text-signal-600"
                  >
                    Configure similar <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

