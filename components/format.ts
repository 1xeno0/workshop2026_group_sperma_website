// Small, dependency-free formatting + color helpers shared by the page components.

export function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "–";
  const abs = Math.abs(v);
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e4) return `${Math.round(v / 1e3)}k`;
  if (abs >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (abs >= 100) return v.toFixed(0);
  if (abs >= 10) return v.toFixed(1);
  if (abs === 0) return "0";
  if (abs < 0.01) return v.toExponential(1);
  return v.toFixed(digits);
}

export function fmtInt(v: number): string {
  return v.toLocaleString("en-US");
}

/** Signed correlation, e.g. "+0.81" / "−0.42" (typographic minus). */
export function fmtR(r: number): string {
  if (!Number.isFinite(r)) return "–";
  const s = Math.abs(r).toFixed(2);
  return r < 0 ? `−${s}` : `+${s}`;
}

export function fmtP(p: number): string {
  if (!Number.isFinite(p)) return "–";
  if (p < 0.001) return "< 0.001";
  return p.toFixed(3);
}

/** Plain-English strength of |r| (Cohen-style rule of thumb). */
export function strength(r: number): string {
  const a = Math.abs(r);
  if (a >= 0.7) return "strong";
  if (a >= 0.4) return "moderate";
  if (a >= 0.2) return "weak";
  return "very weak";
}

// OWID continent regions → fixed colors (readable on light and dark backgrounds).
const REGION_COLORS: Record<string, string> = {
  Africa: "#f59e0b",
  Asia: "#ef4444",
  Europe: "#3b82f6",
  "North America": "#8b5cf6",
  "South America": "#10b981",
  Oceania: "#ec4899",
};
const FALLBACK = ["#14b8a6", "#eab308", "#6366f1", "#f97316", "#84cc16", "#06b6d4"];
export const UNKNOWN_REGION_COLOR = "#9ca3af";

export function regionColor(region: string | null | undefined): string {
  if (!region) return UNKNOWN_REGION_COLOR;
  const known = REGION_COLORS[region];
  if (known) return known;
  let h = 0;
  for (let i = 0; i < region.length; i++) h = (h * 31 + region.charCodeAt(i)) >>> 0;
  return FALLBACK[h % FALLBACK.length];
}

export const SUPPORTED_COLOR = "#16a34a";
export const REJECTED_COLOR = "#dc2626";
