"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { getHypothesisPoints } from "@/lib/api";
import type { Hypothesis, ScatterPoint } from "@/lib/types";
import { UNKNOWN_REGION_COLOR, regionColor } from "./format";

const W = 640;
const H = 400;
const M = { l: 62, r: 16, t: 14, b: 50 };
const PW = W - M.l - M.r;
const PH = H - M.t - M.b;

/** Compact axis tick label: 30000 → "30k", 0.30 → "0.3". */
function fmtTick(v: number): string {
  if (Math.abs(v) >= 1e4) return `${(v / 1e3).toLocaleString("en-US", { maximumFractionDigits: 1 })}k`;
  return v.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; points: ScatterPoint[] };

/** Axis on either a linear or log10 scale: domain transform + "nice" tick values. */
function makeAxis(values: number[], log: boolean, range: [number, number]) {
  const t = (v: number) => (log ? Math.log10(v) : v);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    const tv = t(v);
    if (tv < lo) lo = tv;
    if (tv > hi) hi = tv;
  }
  if (!Number.isFinite(lo)) [lo, hi] = [0, 1];
  if (lo === hi) [lo, hi] = [lo - 1, hi + 1];
  const pad = (hi - lo) * 0.04;
  lo -= pad;
  hi += pad;

  let ticks: number[] = [];
  if (log) {
    const span = hi - lo;
    const mult = span > 4 ? [1] : span > 2 ? [1, 3] : [1, 2, 5];
    for (let e = Math.floor(lo); e <= Math.ceil(hi); e++)
      for (const m of mult) {
        const v = m * 10 ** e;
        if (Math.log10(v) >= lo && Math.log10(v) <= hi) ticks.push(v);
      }
  } else {
    const raw = (hi - lo) / 6;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const stepSize = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw) ?? raw;
    for (let v = Math.ceil(lo / stepSize) * stepSize; v <= hi; v += stepSize) ticks.push(Number(v.toPrecision(10)));
  }
  if (ticks.length > 10) ticks = ticks.filter((_, i) => i % Math.ceil(ticks.length / 8) === 0);

  const scale = (v: number) => range[0] + ((t(v) - lo) / (hi - lo)) * (range[1] - range[0]);
  return { scale, ticks, t, lo, hi };
}

/** Least-squares polynomial (degree 1 or 2) on transformed coordinates. Returns coefficients [a, b, c]. */
function polyFit(xs: number[], ys: number[], degree: 1 | 2): number[] | null {
  const n = xs.length;
  if (n < degree + 2) return null;
  const k = degree + 1;
  // Normal equations: (XᵀX) β = Xᵀy, solved with Gaussian elimination.
  const A = Array.from({ length: k }, () => new Array<number>(k + 1).fill(0));
  for (let i = 0; i < n; i++) {
    const pw = [1, xs[i], xs[i] * xs[i]];
    for (let r = 0; r < k; r++) {
      for (let c = 0; c < k; c++) A[r][c] += pw[r] * pw[c];
      A[r][k] += pw[r] * ys[i];
    }
  }
  for (let c = 0; c < k; c++) {
    let piv = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]];
    if (Math.abs(A[c][c]) < 1e-12) return null;
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let j = c; j <= k; j++) A[r][j] -= f * A[c][j];
    }
  }
  return A.map((row, i) => row[k] / A[i][i]);
}

export function ScatterPlot({ hypothesis: h }: { hypothesis: Hypothesis }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [hover, setHover] = useState<ScatterPoint | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let cancelled = false;
    getHypothesisPoints(h.id)
      .then((points) => {
        if (!cancelled) setState({ status: "ready", points });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: "error", message: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [h.id]);

  const plot = useMemo(() => {
    if (state.status !== "ready") return null;
    const pts = state.points.filter(
      (p) =>
        Number.isFinite(p.x) && Number.isFinite(p.y) && (!h.x_log || p.x > 0) && (!h.y_log || p.y > 0),
    );
    const xa = makeAxis(pts.map((p) => p.x), h.x_log, [M.l, M.l + PW]);
    const ya = makeAxis(pts.map((p) => p.y), h.y_log, [M.t + PH, M.t]);
    const coords = pts.map((p) => ({ p, cx: xa.scale(p.x), cy: ya.scale(p.y) }));

    const coef = polyFit(
      pts.map((p) => xa.t(p.x)),
      pts.map((p) => ya.t(p.y)),
      h.expected_sign === "+ then −" ? 2 : 1,
    );
    let fit: string | null = null;
    if (coef) {
      const segs: string[] = [];
      for (let i = 0; i <= 60; i++) {
        const tx = xa.lo + ((xa.hi - xa.lo) * i) / 60;
        const ty = coef[0] + coef[1] * tx + (coef[2] ?? 0) * tx * tx;
        if (ty < ya.lo || ty > ya.hi) continue;
        const px = M.l + ((tx - xa.lo) / (xa.hi - xa.lo)) * PW;
        const py = M.t + PH - ((ty - ya.lo) / (ya.hi - ya.lo)) * PH;
        segs.push(`${segs.length ? "L" : "M"} ${px.toFixed(1)} ${py.toFixed(1)}`);
      }
      fit = segs.length > 1 ? segs.join(" ") : null;
    }

    const regions = [...new Set(pts.map((p) => p.region ?? "Unknown"))].sort();
    let yMin = Infinity;
    let yMax = -Infinity;
    for (const p of pts) {
      if (p.year < yMin) yMin = p.year;
      if (p.year > yMax) yMax = p.year;
    }
    const countries = new Set(pts.map((p) => p.iso3)).size;
    return { coords, xa, ya, fit, regions, yMin, yMax, countries };
  }, [state, h.x_log, h.y_log, h.expected_sign]);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || !plot) return;
    const rect = svg.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    const vy = ((e.clientY - rect.top) / rect.height) * H;
    let best: ScatterPoint | null = null;
    let bestD = 14 * 14;
    for (const c of plot.coords) {
      const d = (c.cx - vx) ** 2 + (c.cy - vy) ** 2;
      if (d < bestD) {
        bestD = d;
        best = c.p;
      }
    }
    setHover(best);
  };

  if (state.status === "loading")
    return <div className="flex aspect-[16/10] items-center justify-center rounded-xl bg-zinc-100 text-sm text-zinc-500 animate-pulse dark:bg-zinc-800/60">Loading points…</div>;
  if (state.status === "error")
    return <div className="rounded-xl bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">Could not load points: {state.message}</div>;
  if (!plot || plot.coords.length === 0)
    return <div className="rounded-xl bg-zinc-100 p-4 text-sm text-zinc-500 dark:bg-zinc-800/60">No data points for this hypothesis.</div>;

  const hx = hover ? plot.xa.scale(hover.x) : 0;
  const hy = hover ? plot.ya.scale(hover.y) : 0;

  return (
    <figure className="flex flex-col gap-2">
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none"
          role="img"
          aria-label={`Scatter plot: ${h.x_label} versus ${h.y_label}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {plot.xa.ticks.map((v) => {
            const x = plot.xa.scale(v);
            return (
              <g key={`x${v}`}>
                <line x1={x} x2={x} y1={M.t} y2={M.t + PH} className="stroke-zinc-200 dark:stroke-zinc-800" />
                <text x={x} y={M.t + PH + 16} textAnchor="middle" className="fill-zinc-500 text-[11px] dark:fill-zinc-400">
                  {fmtTick(v)}
                </text>
              </g>
            );
          })}
          {plot.ya.ticks.map((v) => {
            const y = plot.ya.scale(v);
            return (
              <g key={`y${v}`}>
                <line x1={M.l} x2={M.l + PW} y1={y} y2={y} className="stroke-zinc-200 dark:stroke-zinc-800" />
                <text x={M.l - 6} y={y + 4} textAnchor="end" className="fill-zinc-500 text-[11px] dark:fill-zinc-400">
                  {fmtTick(v)}
                </text>
              </g>
            );
          })}
          <rect x={M.l} y={M.t} width={PW} height={PH} fill="none" className="stroke-zinc-300 dark:stroke-zinc-700" />

          {plot.coords.map((c, i) => (
            <circle key={i} cx={c.cx} cy={c.cy} r={2.6} fill={regionColor(c.p.region)} fillOpacity={0.5} />
          ))}

          {plot.fit ? (
            <path d={plot.fit} fill="none" strokeWidth={2.5} strokeDasharray="6 4" className="stroke-zinc-900 dark:stroke-zinc-100" />
          ) : null}

          {hover ? (
            <circle cx={hx} cy={hy} r={6} fill="none" strokeWidth={2} className="stroke-zinc-900 dark:stroke-white" />
          ) : null}

          <text x={M.l + PW / 2} y={H - 10} textAnchor="middle" className="fill-zinc-700 text-[12px] font-medium dark:fill-zinc-300">
            {h.x_label}
            {h.x_log && !/log/i.test(h.x_label) ? " (log scale)" : ""}
          </text>
          <text
            transform={`translate(14, ${M.t + PH / 2}) rotate(-90)`}
            textAnchor="middle"
            className="fill-zinc-700 text-[12px] font-medium dark:fill-zinc-300"
          >
            {h.y_label}
            {h.y_log && !/log/i.test(h.y_label) ? " (log scale)" : ""}
          </text>
        </svg>

        {hover ? (
          <div
            className="pointer-events-none absolute z-10 w-max max-w-[220px] -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-lg bg-zinc-900 px-3 py-2 text-xs text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900"
            style={{ left: `${(hx / W) * 100}%`, top: `${(hy / H) * 100}%` }}
          >
            <div className="font-semibold">
              {hover.name} <span className="opacity-60">({hover.iso3})</span>
            </div>
            <div className="opacity-80">
              {hover.year} · {hover.region ?? "unknown region"}
            </div>
            <div className="mt-1">
              {h.x_label.replace(/\s*\(.*\)$/, "")}:{" "}
              <span className="font-mono">{hover.x.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
            </div>
            <div>
              {h.y_label.replace(/\s*\(.*\)$/, "")}:{" "}
              <span className="font-mono">{hover.y.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
            </div>
          </div>
        ) : null}
      </div>

      <figcaption className="flex flex-col gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {plot.regions.map((r) => (
            <span key={r} className="inline-flex items-center gap-1">
              <span
                className="inline-block size-2.5 rounded-full"
                style={{ background: r === "Unknown" ? UNKNOWN_REGION_COLOR : regionColor(r) }}
              />
              {r}
            </span>
          ))}
          {plot.fit ? (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-4 border-t-2 border-dashed border-zinc-900 dark:border-zinc-100" />
              {h.expected_sign === "+ then −" ? "quadratic" : "linear"} trend on the plotted scale
            </span>
          ) : null}
        </div>
        <div>
          {plot.coords.length.toLocaleString("en-US")} points · {plot.countries} countries · years {plot.yMin}–{plot.yMax}
          {plot.countries === plot.coords.length ? " (one point per country: its latest year with both values)" : ""}
        </div>
      </figcaption>
    </figure>
  );
}
