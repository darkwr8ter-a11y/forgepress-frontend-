"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Division, GalleryItem } from "@/lib/types";
import { FALLBACK_DIVISIONS, FALLBACK_GALLERY } from "@/lib/fallbackCatalog";
import { WorkGallery } from "@/components/storefront/WorkGallery";

export default function GalleryPage() {
  const [divisions, setDivisions] = useState<Division[]>(FALLBACK_DIVISIONS);
  const [items, setItems] = useState<GalleryItem[]>(FALLBACK_GALLERY);

  useEffect(() => {
    async function load() {
      try {
        const [d, g] = await Promise.all([
          apiFetch<{ divisions: Division[] }>("/api/v1/divisions"),
          apiFetch<{ items: GalleryItem[] }>("/api/v1/gallery"),
        ]);
        if (d.divisions?.length) setDivisions(d.divisions);
        if (g.items?.length) setItems(g.items);
      } catch {
        // fallback remains displayed
      }
    }
    load();
  }, []);

  return (
    <div className="min-h-[70vh]">
      <div className="border-b border-paper-300 bg-forest-950 py-12 text-paper-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-signal-500">
            REAL-WORK ARCHIVE
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Production Gallery Across Six Divisions
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-paper-300">
            Filter finished print runs by product division and launch any specification straight
            into the parameter-driven configurator.
          </p>
        </div>
      </div>
      <WorkGallery items={items} divisions={divisions} />
    </div>
  );
}

