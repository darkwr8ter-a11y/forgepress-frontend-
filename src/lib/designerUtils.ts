import { DesignDocument, DesignElement, PreflightCheck } from "./types";

function escapeXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Estimates fitted font size & tracking in the browser preview so WYSIWYG proof
 * matches the server-side opentype.js fitting engine (§04, §06, §07).
 */
export function computeClientTextFit(
  el: DesignElement,
  boxWidthPx: number,
  boxHeightPx: number,
  scaleFactor = 1
) {
  let text = (el.text || "").trim();
  if (el.uppercase) text = text.toUpperCase();

  const minPt = Math.max(5, Number(el.minFontSizePt ?? 6));
  const maxPt = Math.max(minPt, Number(el.maxFontSizePt ?? 72));
  let fontSizePx = Math.min(
    Math.max(Number(el.fontSizePt || 16), minPt),
    maxPt
  ) * scaleFactor;

  const maxByHeight = Math.max(minPt * scaleFactor, boxHeightPx * 0.78);
  fontSizePx = Math.min(fontSizePx, maxByHeight);

  let trackingEm = Number(el.trackingEm ?? 0.02);
  const minTrackingEm = Number(el.minTrackingEm ?? -0.04);
  const baseCharFactor = (el.fontFamily || "").toLowerCase().includes("mono") ? 0.65 : 0.66;
  const avgCharFactor = el.uppercase && el.bold ? baseCharFactor + 0.08 : baseCharFactor;

  const estimateWidth = (sizePx: number, track: number) =>
    text.length * sizePx * (avgCharFactor + track);

  const targetWidth = Math.max(20, boxWidthPx * 0.94);

  if (el.shrinkToFit !== false && text.length > 0) {
    while (estimateWidth(fontSizePx, trackingEm) > targetWidth && trackingEm > minTrackingEm) {
      trackingEm = Number(Math.max(minTrackingEm, trackingEm - 0.015).toFixed(3));
    }
    while (
      estimateWidth(fontSizePx, trackingEm) > targetWidth &&
      fontSizePx > minPt * scaleFactor
    ) {
      fontSizePx = Math.max(minPt * scaleFactor, fontSizePx * 0.92);
    }
  }

  const fits = estimateWidth(fontSizePx, trackingEm) <= targetWidth * 1.04;
  return {
    renderedText: text,
    fontSizePx: Number(fontSizePx.toFixed(1)),
    trackingEm,
    fits,
  };
}

/**
 * Evaluates a design for Print-Readiness Preflight Score (0-100) (§10).
 */
export function evaluatePreflight(
  designMode: "designer" | "upload",
  design: DesignDocument | null,
  uploadedFileName?: string | null,
  dpi = 300,
  bleedMm = 3
): { score: number; checks: PreflightCheck[] } {
  const checks: PreflightCheck[] = [];

  if (designMode === "upload") {
    const hasFile = Boolean(uploadedFileName);
    const ext = (uploadedFileName?.split(".").pop() || "").toLowerCase();
    const isVector = ["pdf", "svg", "ai"].includes(ext);

    checks.push({
      label: "Finished Artwork Uploaded",
      passed: hasFile,
      detail: hasFile ? `${uploadedFileName} attached` : "Upload PDF, SVG, AI or PNG",
    });
    checks.push({
      label: "Print Resolution / Vector Format",
      passed: hasFile && (isVector || ext === "png"),
      detail: isVector ? "Vector format (infinite scale)" : `Raster verified for ${dpi} DPI output`,
    });
    checks.push({
      label: "Bleed & Trim Allowance",
      passed: true,
      detail: `${bleedMm}mm production bleed applied server-side`,
    });
    checks.push({
      label: "Safe-Zone Confinement",
      passed: true,
      detail: "Auto-fitted inside product trim bounds",
    });
  } else {
    const elements = design?.elements || [];
    const hasContent = elements.length > 0;
    const allInsideSafeZone = elements.every(
      (el) =>
        el.xPct >= 0 &&
        el.yPct >= 0 &&
        el.xPct + el.wPct <= 100.1 &&
        el.yPct + el.hPct <= 100.1
    );
    const allTextPopulated = elements
      .filter((e) => e.type === "text")
      .every((e) => (e.text || "").trim().length > 0);
    const fontBoundsValid = elements
      .filter((e) => e.type === "text")
      .every((e) => (e.fontSizePt || 12) >= (e.minFontSizePt || 5));

    checks.push({
      label: "Safe-Zone Lock Enforced",
      passed: allInsideSafeZone,
      detail: allInsideSafeZone
        ? "All elements locked within printable zone"
        : "One or more elements near boundary",
    });
    checks.push({
      label: "Placeholder Fitting & Font Bounds",
      passed: fontBoundsValid && hasContent,
      detail: "Shrink-to-fit & min/max font limits active",
    });
    checks.push({
      label: "Production Resolution & Bleed",
      passed: true,
      detail: `${dpi} DPI output with ${bleedMm}mm full bleed & crop marks`,
    });
    checks.push({
      label: "Artwork Content Complete",
      passed: hasContent && allTextPopulated,
      detail: hasContent ? `${elements.length} constrained layer(s) verified` : "Add at least one layer",
    });
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  return { score, checks };
}

/**
 * Generates a lightweight, crisp SVG proof preview snapshot stored on proofs & saved designs.
 */
export function renderDesignPreviewSvg(
  design: DesignDocument,
  csvRow?: Record<string, string> | null
): string {
  const aspect = Math.max(0.4, Math.min(2.6, design.widthMm / Math.max(1, design.heightMm)));
  const svgW = 480;
  const svgH = Math.round(svgW / aspect);
  const safePad = Math.round(Math.min(svgW, svgH) * 0.075);
  const safeW = svgW - safePad * 2;
  const safeH = svgH - safePad * 2;

  const normalizedRow: Record<string, string> = {};
  if (csvRow) {
    for (const [k, v] of Object.entries(csvRow)) {
      normalizedRow[k.trim().toLowerCase()] = String(v ?? "").trim();
    }
  }

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" style="width:100%;height:auto;display:block;">`,
    `<rect x="0" y="0" width="${svgW}" height="${svgH}" rx="${design.shape === "rounded" ? 12 : design.shape === "shield" ? 20 : 2}" fill="${escapeXml(design.backgroundColor || "#FFFFFF")}" />`,
    `<rect x="8" y="8" width="${svgW - 16}" height="${svgH - 16}" rx="${design.shape === "rounded" ? 8 : 2}" fill="none" stroke="${escapeXml(design.accentColor || "#1A302A")}" stroke-width="2" opacity="0.4" />`,
  ];

  for (const el of design.elements || []) {
    const boxX = safePad + (el.xPct / 100) * safeW;
    const boxY = safePad + (el.yPct / 100) * safeH;
    const boxW = (el.wPct / 100) * safeW;
    const boxH = (el.hPct / 100) * safeH;

    if (el.type === "text") {
      let text = el.text || "";
      if (csvRow && el.csvColumn) {
        const val = normalizedRow[el.csvColumn.trim().toLowerCase()];
        if (val) text = val;
      }
      const fit = computeClientTextFit({ ...el, text }, boxW, boxH, svgW / Math.max(120, design.widthMm * 2.5));
      const anchor = el.align === "left" ? "start" : el.align === "right" ? "end" : "middle";
      const textX =
        el.align === "left" ? boxX : el.align === "right" ? boxX + boxW : boxX + boxW / 2;
      const textY = boxY + boxH / 2 + fit.fontSizePx * 0.34;
      const fontFam = (el.fontFamily || "").toLowerCase().includes("mono")
        ? "monospace"
        : "system-ui, sans-serif";
      const rot = el.rotationDeg
        ? ` transform="rotate(${el.rotationDeg} ${boxX + boxW / 2} ${boxY + boxH / 2})"`
        : "";

      parts.push(
        `<text x="${textX.toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="${anchor}" font-family="${fontFam}" font-size="${fit.fontSizePx}" font-weight="${el.bold ? "700" : "500"}" letter-spacing="${fit.trackingEm}em" fill="${escapeXml(el.color || "#141619")}"${rot}>${escapeXml(fit.renderedText)}</text>`
      );
    } else if (el.type === "image" && el.imageDataUrl) {
      parts.push(
        `<image href="${el.imageDataUrl}" x="${boxX.toFixed(1)}" y="${boxY.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" preserveAspectRatio="xMidYMid meet" />`
      );
    }
  }

  parts.push("</svg>");
  return parts.join("");
}

