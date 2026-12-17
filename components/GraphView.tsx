"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import type { DatasetMeta, Graph, GraphEdge, GraphNode, Hypothesis } from "@/lib/types";
import { REJECTED_COLOR, SUPPORTED_COLOR, fmtInt, fmtNum, fmtP, fmtR, strength } from "./format";
import { ExternalLink, Stat, VerdictBadge, card } from "./ui";

type Mode = "simple" | "detailed";
type Active = { type: "node" | "edge"; id: string } | null;

// Indicator rows are ordered so that every hypothesis arrow only spans 1–2 rows.
// Unknown indicator ids (if the API adds some) are appended at the end.
const INDICATOR_ORDER = ["renewables", "energy", "co2", "gdp", "life_expectancy", "poverty"];

const W = 1000;
const ROW = 86;
const PAD_TOP = 64;
const PAD_BOTTOM = 28;
const ARROW = 11;
const NEUTRAL = "#a1a1aa";
const CENTRAL = "#f59e0b";

type Box = { x: number; y: number; w: number; h: number };
type Arc = {
  edge: GraphEdge;
  hyp: Hypothesis | undefined;
  r: number;
  supported: boolean;
  path: string;
  labelX: number;
  labelY: number;
};
type Link = { edge: GraphEdge; path: string };

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

/** Word-wrap a node label into at most two lines of ~`max` characters. */
function wrap(s: string, max: number): string[] {
  if (s.length <= max) return [s];
  const words = s.split(" ");
  let first = "";
  while (words.length && (first + " " + words[0]).trim().length <= max) first = `${first} ${words.shift()}`.trim();
  if (!first) return [truncate(s, max)];
  return [first, truncate(words.join(" "), max)];
}

function layout(graph: Graph, hypById: Map<string, Hypothesis>, mode: Mode) {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const rank = (id: string) => {
    const i = INDICATOR_ORDER.indexOf(id);
    return i === -1 ? INDICATOR_ORDER.length : i;
  };
  const indicators = graph.nodes
    .filter((n) => n.kind === "indicator")
    .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
  const indIndex = new Map(indicators.map((n, i) => [n.id, i]));

  // Datasets sorted by the mean row of the indicators they provide → straight-ish "provides" links.
  const provides = graph.edges.filter((e) => e.kind === "provides");
  const meanRow = (d: GraphNode) => {
    const rows = provides
      .filter((e) => e.source === d.id || e.target === d.id)
      .map((e) => indIndex.get(e.source === d.id ? e.target : e.source))
      .filter((v): v is number => v !== undefined);
    return rows.length ? rows.reduce((a, b) => a + b, 0) / rows.length : Number.MAX_SAFE_INTEGER;
  };
  const datasets = graph.nodes
    .filter((n) => n.kind === "dataset")
    .sort((a, b) => meanRow(a) - meanRow(b) || a.id.localeCompare(b.id));
  const keys = graph.nodes.filter((n) => n.kind === "key");

  const rows = Math.max(indicators.length, datasets.length, 3);
  const H = PAD_TOP + rows * ROW + PAD_BOTTOM;
  const bodyH = rows * ROW;
  const boxes = new Map<string, Box>();
  const detailed = mode === "detailed";

  const indX = detailed ? 520 : 170;
  const indW = detailed ? 170 : 190;
  indicators.forEach((n, i) => {
    const h = 54 + 5 * Math.min(n.degree ?? 0, 4);
    const y = PAD_TOP + (i + 0.5) * (bodyH / indicators.length);
    boxes.set(n.id, { x: indX, y, w: indW, h });
  });
  if (detailed) {
    datasets.forEach((n, i) => {
      boxes.set(n.id, { x: 275, y: PAD_TOP + (i + 0.5) * (bodyH / datasets.length), w: 190, h: 58 });
    });
    keys.forEach((n, i) => {
      boxes.set(n.id, { x: 72, y: PAD_TOP + (i + 0.5) * (bodyH / keys.length), w: 96, h: 96 });
    });
  }

  // Hypothesis arcs bulge to the right of the indicator column.
  const hypEdges = graph.edges.filter(
    (e) => e.kind === "hypothesis" && indIndex.has(e.source) && indIndex.has(e.target),
  );
  // Spread attachment ports so several arcs on one node don't start at the same point.
  const ports = new Map<string, number>(); // `${edgeId}:${nodeId}` → y
  for (const n of indicators) {
    const touching = hypEdges
      .filter((e) => e.source === n.id || e.target === n.id)
      .map((e) => ({ e, other: indIndex.get(e.source === n.id ? e.target : e.source)! }))
      .sort((a, b) => a.other - b.other);
    const box = boxes.get(n.id)!;
    const m = touching.length;
    const gap = m > 1 ? Math.min(12, (box.h - 18) / (m - 1)) : 0;
    touching.forEach(({ e }, k) => ports.set(`${e.id}:${n.id}`, box.y + (k - (m - 1) / 2) * gap));
  }

  const x0 = indX + indW / 2;
  const base = detailed ? 110 : 90;
  const step = detailed ? 170 : 120;
  const maxBulge = (W - (detailed ? 80 : 420) - x0) / 0.75;
  const pairCount = new Map<string, number>();
  const arcs: Arc[] = hypEdges.map((edge) => {
    const hyp = edge.hypothesis ? hypById.get(edge.hypothesis) : undefined;
    const r = edge.weight ?? hyp?.r ?? 0;
    const supported = edge.supported ?? hyp?.supported ?? false;
    const span = Math.abs(indIndex.get(edge.target)! - indIndex.get(edge.source)!);
    const pairKey = [edge.source, edge.target].sort().join("|");
    const dup = pairCount.get(pairKey) ?? 0;
    pairCount.set(pairKey, dup + 1);
    const bulge = Math.min(base + Math.max(span - 1, 0) * step + dup * 40, maxBulge);
    const ys = ports.get(`${edge.id}:${edge.source}`)!;
    const yt = ports.get(`${edge.id}:${edge.target}`)!;
    const xEnd = x0 + ARROW;
    const path = `M ${x0} ${ys} C ${x0 + bulge} ${ys}, ${x0 + bulge} ${yt}, ${xEnd} ${yt}`;
    return { edge, hyp, r, supported, path, labelX: x0 + 0.75 * bulge, labelY: (ys + yt) / 2 };
  });
  // Nudge labels that would overlap.
  const sorted = [...arcs].sort((a, b) => a.labelY - b.labelY);
  for (let i = 1; i < sorted.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = sorted[j];
      const b = sorted[i];
      if (Math.abs(a.labelX - b.labelX) < (detailed ? 152 : 70) && Math.abs(a.labelY - b.labelY) < (detailed ? 38 : 30)) {
        b.labelY = a.labelY + (detailed ? 40 : 30);
      }
    }
  }

  const links: Link[] = [];
  if (detailed) {
    for (const edge of graph.edges) {
      if (edge.kind === "hypothesis") continue;
      const a = boxes.get(edge.source);
      const b = boxes.get(edge.target);
      if (!a || !b) continue;
      const [l, r] = a.x <= b.x ? [a, b] : [b, a];
      const sx = l.x + l.w / 2;
      const tx = r.x - r.w / 2;
      const mx = (sx + tx) / 2;
      links.push({ edge, path: `M ${sx} ${l.y} C ${mx} ${l.y}, ${mx} ${r.y}, ${tx} ${r.y}` });
    }
  }

  return { H, boxes, nodeById, indicators, datasets, keys, arcs, links };
}

export function GraphView({
  graph,
  hypotheses,
  datasets,
}: {
  graph: Graph;
  hypotheses: Hypothesis[];
  datasets: DatasetMeta[];
}) {
  const [mode, setMode] = useState<Mode>("detailed");
  const [hovered, setHovered] = useState<Active>(null);
  const [selected, setSelected] = useState<Active>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const hypById = useMemo(() => new Map(hypotheses.map((h) => [h.id as string, h])), [hypotheses]);
  const L = useMemo(() => layout(graph, hypById, mode), [graph, hypById, mode]);
  const detailed = mode === "detailed";
  const active = hovered ?? selected;

  // Everything connected to the active item stays bright; the rest is dimmed.
  const lit = useMemo(() => {
    if (!active) return null;
    const s = new Set<string>([active.id]);
    const visibleEdges = [...L.arcs.map((a) => a.edge), ...L.links.map((l) => l.edge)];
    if (active.type === "node") {
      for (const e of visibleEdges)
        if (e.source === active.id || e.target === active.id) [e.id, e.source, e.target].forEach((x) => s.add(x));
    } else {
      const e = visibleEdges.find((x) => x.id === active.id);
      if (e) [e.source, e.target].forEach((x) => s.add(x));
    }
    return s;
  }, [active, L]);
  const dim = (id: string) => (lit && !lit.has(id) ? 0.18 : 1);

  const bind = (a: NonNullable<Active>) => ({
    onMouseEnter: () => setHovered(a),
    onMouseLeave: () => setHovered(null),
    onClick: () => setSelected((cur) => (cur && cur.id === a.id ? null : a)),
    onFocus: () => setSelected(a),
    onKeyDown: (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setSelected(null);
    },
    tabIndex: 0,
    role: "button",
    style: { cursor: "pointer", outline: "none" },
  });

  const supportedCount = L.arcs.filter((a) => a.supported).length;

  return (
    <div className={`${card} p-0`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          <strong className="text-zinc-900 dark:text-zinc-100">{supportedCount}</strong> of {L.arcs.length} hypothesis
          arrows supported by the data · central node:{" "}
          <strong className="text-amber-600 dark:text-amber-400">
            {L.nodeById.get(graph.central_node)?.label ?? graph.central_node}
          </strong>
        </p>
        <div role="tablist" aria-label="Graph detail level" className="inline-flex rounded-full bg-zinc-100 p-1 text-sm dark:bg-zinc-800">
          {(["simple", "detailed"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setSelected(null);
                setHovered(null);
              }}
              className={`rounded-full px-4 py-1 font-medium capitalize transition-colors ${
                mode === m
                  ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-x-auto p-3">
          <p className="px-2 pb-2 text-xs text-zinc-500 md:hidden dark:text-zinc-400">
            Swipe sideways to see the whole graph →
          </p>
          <svg
            viewBox={`0 0 ${W} ${L.H}`}
            className="h-auto w-full min-w-[720px] select-none"
            role="img"
            aria-label="Graph of datasets, indicators and hypothesis arrows"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelected(null);
            }}
          >
            <defs>
              {L.arcs.map((a) => (
                <marker
                  key={a.edge.id}
                  id={`${uid}-arrow-${a.edge.id.replace(/[^a-zA-Z0-9_-]/g, "")}`}
                  viewBox="0 0 10 10"
                  refX="0"
                  refY="5"
                  markerUnits="userSpaceOnUse"
                  markerWidth={ARROW + 2 * Math.abs(a.r)}
                  markerHeight={ARROW + 2 * Math.abs(a.r)}
                  orient="auto"
                >
                  <path d="M0,0 L10,5 L0,10 z" fill={a.supported ? SUPPORTED_COLOR : REJECTED_COLOR} />
                </marker>
              ))}
            </defs>

            {detailed ? (
              <g className="fill-zinc-500 text-[12px] font-semibold uppercase tracking-wider dark:fill-zinc-400">
                <text x={72} y={26} textAnchor="middle">Join key</text>
                <text x={275} y={26} textAnchor="middle">Datasets</text>
                <text x={520} y={26} textAnchor="middle">Indicators</text>
                <text x={760} y={26} textAnchor="middle">Hypotheses (arrows)</text>
              </g>
            ) : (
              <g className="fill-zinc-500 text-[12px] font-semibold uppercase tracking-wider dark:fill-zinc-400">
                <text x={170} y={26} textAnchor="middle">Indicators</text>
                <text x={480} y={26} textAnchor="middle">Hypotheses and verdicts</text>
              </g>
            )}

            {/* join + provides links */}
            {L.links.map(({ edge, path }) => (
              <g key={edge.id} opacity={dim(edge.id)} {...bind({ type: "edge", id: edge.id })}>
                <path d={path} fill="none" stroke="transparent" strokeWidth={12} />
                <path
                  d={path}
                  fill="none"
                  stroke={NEUTRAL}
                  strokeWidth={edge.kind === "join" ? 1.5 : 2}
                  strokeDasharray={edge.kind === "join" ? "3 4" : undefined}
                />
              </g>
            ))}

            {/* hypothesis arcs */}
            {L.arcs.map((a) => {
              const color = a.supported ? SUPPORTED_COLOR : REJECTED_COLOR;
              const label = a.edge.hypothesis ?? a.edge.label;
              return (
                <g key={a.edge.id} opacity={dim(a.edge.id)} {...bind({ type: "edge", id: a.edge.id })}>
                  <path d={a.path} fill="none" stroke="transparent" strokeWidth={16} />
                  <path
                    d={a.path}
                    fill="none"
                    stroke={color}
                    strokeWidth={1.5 + 7 * Math.abs(a.r)}
                    strokeDasharray={a.supported ? undefined : "8 5"}
                    strokeLinecap="round"
                    markerEnd={`url(#${uid}-arrow-${a.edge.id.replace(/[^a-zA-Z0-9_-]/g, "")})`}
                  />
                  {detailed ? (
                    <g transform={`translate(${a.labelX}, ${a.labelY})`}>
                      <rect x={-76} y={-17} width={152} height={34} rx={9} fill={color} />
                      <text y={-2} textAnchor="middle" className="fill-white text-[13px] font-bold">
                        {label} · r {fmtR(a.r)}
                      </text>
                      <text y={11} textAnchor="middle" className="fill-white/85 text-[10px]">
                        expected {a.edge.expected_sign ?? a.hyp?.expected_sign ?? "?"}
                        {a.hyp ? ` · R² ${a.hyp.r2.toFixed(2)}` : ""}
                      </text>
                    </g>
                  ) : (
                    <g transform={`translate(${a.labelX}, ${a.labelY})`}>
                      <rect x={-30} y={-12} width={60} height={24} rx={12} fill={color} />
                      <text y={4.5} textAnchor="middle" className="fill-white text-[12px] font-bold">
                        {label} {a.supported ? "✓" : "✗"}
                      </text>
                      <text
                        x={38}
                        y={4.5}
                        className="fill-zinc-800 stroke-white text-[12px] dark:fill-zinc-200 dark:stroke-zinc-900"
                        strokeWidth={4}
                        paintOrder="stroke"
                      >
                        {truncate(a.hyp?.plain_summary ?? a.edge.plain_summary ?? a.edge.label, 84)}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* nodes */}
            {[...L.keys, ...L.datasets, ...L.indicators].map((n) => {
              const b = L.boxes.get(n.id);
              if (!b) return null;
              const central = n.id === graph.central_node;
              const isSel = selected?.id === n.id;
              if (n.kind === "key") {
                return (
                  <g key={n.id} opacity={dim(n.id)} {...bind({ type: "node", id: n.id })}>
                    <circle
                      cx={b.x}
                      cy={b.y}
                      r={b.w / 2}
                      className="fill-blue-50 stroke-blue-500 dark:fill-blue-950"
                      strokeWidth={isSel ? 3.5 : 2}
                    />
                    <text x={b.x} y={b.y - 6} textAnchor="middle" className="fill-blue-900 text-[13px] font-bold dark:fill-blue-200">
                      Join key
                    </text>
                    <text x={b.x} y={b.y + 10} textAnchor="middle" className="fill-blue-800 text-[11px] dark:fill-blue-300">
                      ISO-3 × year
                    </text>
                  </g>
                );
              }
              const isDataset = n.kind === "dataset";
              return (
                <g key={n.id} opacity={dim(n.id)} {...bind({ type: "node", id: n.id })}>
                  {central ? (
                    <rect
                      x={b.x - b.w / 2 - 6}
                      y={b.y - b.h / 2 - 6}
                      width={b.w + 12}
                      height={b.h + 12}
                      rx={16}
                      fill={CENTRAL}
                      opacity={0.25}
                    />
                  ) : null}
                  <rect
                    x={b.x - b.w / 2}
                    y={b.y - b.h / 2}
                    width={b.w}
                    height={b.h}
                    rx={isDataset ? 8 : 12}
                    className={
                      isDataset
                        ? "fill-zinc-100 stroke-zinc-400 dark:fill-zinc-800 dark:stroke-zinc-600"
                        : "fill-white stroke-zinc-700 dark:fill-zinc-900 dark:stroke-zinc-300"
                    }
                    stroke={central ? CENTRAL : undefined}
                    strokeWidth={central ? 3 : isSel ? 3 : 1.5}
                  />
                  {isDataset ? (
                    <>
                      <text
                        x={b.x}
                        y={b.y - (wrap(n.label, 26).length > 1 ? 13 : 5)}
                        textAnchor="middle"
                        className="fill-zinc-500 font-mono text-[11px] font-bold dark:fill-zinc-400"
                      >
                        {n.id.toUpperCase()}
                      </text>
                      <text textAnchor="middle" className="fill-zinc-900 text-[12px] font-medium dark:fill-zinc-100">
                        {wrap(n.label, 26).map((line, i, all) => (
                          <tspan key={i} x={b.x} y={b.y + (all.length > 1 ? 3 : 12) + i * 14}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </>
                  ) : (
                    <>
                      <text textAnchor="middle" className="fill-zinc-900 text-[14px] font-semibold dark:fill-zinc-100">
                        {wrap(n.label, 22).map((line, i, all) => (
                          <tspan key={i} x={b.x} y={b.y + (all.length > 1 ? -10 : -2) + i * 16}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                      <text
                        x={b.x}
                        y={b.y + (wrap(n.label, 22).length > 1 ? 21 : 14)}
                        textAnchor="middle"
                        className="fill-zinc-500 text-[11px] dark:fill-zinc-400"
                      >
                        {n.degree ?? 0} supported link{(n.degree ?? 0) === 1 ? "" : "s"}
                      </text>
                      {central ? (
                        <text x={b.x} y={b.y - b.h / 2 - 11} textAnchor="middle" className="text-[11px] font-bold" fill={CENTRAL}>
                          ★ central node
                        </text>
                      ) : null}
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <aside className="border-t border-zinc-200 p-5 text-sm lg:border-t-0 lg:border-l dark:border-zinc-800" aria-live="polite">
          <InfoPanel
            active={active}
            graph={graph}
            nodeById={L.nodeById}
            hypById={hypById}
            datasets={datasets}
            pinned={!hovered && !!selected}
            onClear={() => setSelected(null)}
          />
        </aside>
      </div>

      <Legend detailed={detailed} />
    </div>
  );
}

function InfoPanel({
  active,
  graph,
  nodeById,
  hypById,
  datasets,
  pinned,
  onClear,
}: {
  active: Active;
  graph: Graph;
  nodeById: Map<string, GraphNode>;
  hypById: Map<string, Hypothesis>;
  datasets: DatasetMeta[];
  pinned: boolean;
  onClear: () => void;
}) {
  const label = (id: string) => nodeById.get(id)?.label ?? id;

  if (!active) {
    const central = nodeById.get(graph.central_node);
    return (
      <div className="flex flex-col gap-3 text-zinc-600 dark:text-zinc-400">
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">How to read this graph</h3>
        <p>
          <strong>Hover</strong> (or tap) a box or an arrow to see what it means. <strong>Click</strong> to keep the
          explanation open.
        </p>
        <p>
          Each arrow is one hypothesis “A influences B”. Green arrows were confirmed by the data, red dashed ones were
          not. Thicker arrows mean a stronger correlation.
        </p>
        {central ? (
          <p>
            The most connected indicator is <strong className="text-amber-600 dark:text-amber-400">{central.label}</strong>{" "}
            with {central.degree ?? 0} supported links.
          </p>
        ) : null}
      </div>
    );
  }

  const header = (title: string, kicker: string) => (
    <div className="flex items-start justify-between gap-2">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{kicker}</div>
        <h3 className="text-base font-semibold leading-snug">{title}</h3>
      </div>
      {pinned ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Close explanation"
          className="rounded-full px-2 text-lg leading-none text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          ×
        </button>
      ) : null}
    </div>
  );

  if (active.type === "edge") {
    const edge = graph.edges.find((e) => e.id === active.id);
    if (!edge) return null;
    if (edge.kind !== "hypothesis") {
      return (
        <div className="flex flex-col gap-2">
          {header(edge.label || `${label(edge.source)} → ${label(edge.target)}`, edge.kind === "join" ? "Join link" : "Dataset provides indicator")}
          <p className="text-zinc-600 dark:text-zinc-400">
            {edge.kind === "join"
              ? `${label(edge.source === "key" ? edge.target : edge.source)} is matched to the other datasets by country (ISO-3 code) and year.`
              : `The indicator “${label(edge.target)}” comes from the dataset “${label(edge.source)}”.`}
          </p>
        </div>
      );
    }
    const h = edge.hypothesis ? hypById.get(edge.hypothesis) : undefined;
    const r = edge.weight ?? h?.r ?? 0;
    const supported = edge.supported ?? h?.supported ?? false;
    return (
      <div className="flex flex-col gap-3">
        {header(h?.title ?? edge.label, `${edge.hypothesis ?? "Hypothesis"} · ${label(edge.source)} → ${label(edge.target)}`)}
        <div>
          <VerdictBadge supported={supported} />
        </div>
        <p className="text-zinc-700 dark:text-zinc-300">{h?.plain_summary ?? edge.plain_summary}</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Correlation r" value={fmtR(r)} hint={`${strength(r)} ${r >= 0 ? "positive" : "negative"} relationship`} />
          {h ? <Stat label="R²" value={h.r2.toFixed(2)} hint="share of variation explained" /> : null}
          {h ? <Stat label="p-value" value={fmtP(h.p)} hint="probability of a result this strong by chance" /> : null}
          {h ? <Stat label="n" value={fmtInt(h.n)} hint="observations (countries) in the test" /> : null}
          <Stat label="Expected" value={edge.expected_sign ?? h?.expected_sign ?? "?"} />
          {h?.beta !== null && h?.beta !== undefined ? <Stat label="β" value={fmtNum(h.beta, 3)} /> : null}
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          In plain words: a {strength(r)} {r >= 0 ? "positive" : "negative"} link
          {h ? `; the fitted model explains about ${Math.round(h.r2 * 100)}% of the differences between countries` : ""}.
        </p>
        {edge.hypothesis ? (
          <a href={`#hyp-${edge.hypothesis}`} className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
            See the scatter plot ↓
          </a>
        ) : null}
      </div>
    );
  }

  const node = nodeById.get(active.id);
  if (!node) return null;

  if (node.kind === "key") {
    return (
      <div className="flex flex-col gap-2">
        {header("Country ISO-3 code × year", "Join key (hub)")}
        <p className="text-zinc-600 dark:text-zinc-400">
          {node.description ??
            "Every row in every dataset is identified by a three-letter country code (e.g. DEU, BRA) and a year. That shared key lets us put all five datasets side by side."}
        </p>
        <p className="text-zinc-600 dark:text-zinc-400">Connected datasets: {datasets.length}</p>
      </div>
    );
  }

  if (node.kind === "dataset") {
    const meta = datasets.find((d) => d.id === node.id);
    return (
      <div className="flex flex-col gap-2">
        {header(meta?.name ?? node.label, `Dataset ${node.id.toUpperCase()}`)}
        <p className="text-zinc-600 dark:text-zinc-400">{meta?.description ?? node.description}</p>
        {meta ? (
          <p className="text-zinc-600 dark:text-zinc-400">
            {fmtInt(meta.coverage.countries)} countries, {meta.coverage.year_min}–{meta.coverage.year_max},{" "}
            {fmtInt(meta.coverage.rows)} rows.
          </p>
        ) : null}
        {node.source_url ?? meta?.source_url ? (
          <ExternalLink href={(node.source_url ?? meta?.source_url)!}>Source page</ExternalLink>
        ) : null}
      </div>
    );
  }

  const incident = graph.edges.filter((e) => e.kind === "hypothesis" && (e.source === node.id || e.target === node.id));
  const providers = graph.edges.filter((e) => e.kind === "provides" && e.target === node.id).map((e) => label(e.source));
  return (
    <div className="flex flex-col gap-3">
      {header(node.label, node.id === graph.central_node ? "Indicator · ★ central node" : "Indicator")}
      {node.description ? <p className="text-zinc-600 dark:text-zinc-400">{node.description}</p> : null}
      {providers.length ? <p className="text-zinc-600 dark:text-zinc-400">From: {providers.join(", ")}</p> : null}
      <p className="text-zinc-600 dark:text-zinc-400">
        Involved in {incident.length} hypothes{incident.length === 1 ? "is" : "es"}, {node.degree ?? 0} supported.
      </p>
      <ul className="flex flex-col gap-1.5">
        {incident.map((e) => {
          const h = e.hypothesis ? hypById.get(e.hypothesis) : undefined;
          const ok = e.supported ?? h?.supported ?? false;
          return (
            <li key={e.id} className="flex items-center justify-between gap-2">
              <span>
                <span className="font-mono font-semibold">{e.hypothesis}</span> {label(e.source)} → {label(e.target)}
              </span>
              <span className={ok ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}>
                {ok ? "✓" : "✗"} r {fmtR(e.weight ?? h?.r ?? 0)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Legend({ detailed }: { detailed: boolean }) {
  const item = "flex items-center gap-2";
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-zinc-200 px-5 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
      <span className={item}>
        <svg width="34" height="10" aria-hidden>
          <line x1="0" y1="5" x2="34" y2="5" stroke={SUPPORTED_COLOR} strokeWidth="4" />
        </svg>
        supported hypothesis
      </span>
      <span className={item}>
        <svg width="34" height="10" aria-hidden>
          <line x1="0" y1="5" x2="34" y2="5" stroke={REJECTED_COLOR} strokeWidth="4" strokeDasharray="8 5" />
        </svg>
        not supported
      </span>
      <span className={item}>
        <svg width="34" height="12" aria-hidden>
          <line x1="0" y1="6" x2="15" y2="6" stroke={NEUTRAL} strokeWidth="1.5" />
          <line x1="19" y1="6" x2="34" y2="6" stroke={NEUTRAL} strokeWidth="8" />
        </svg>
        thickness = strength |r|
      </span>
      <span className={item}>arrow = direction “A → B”, r sign = +/− relationship</span>
      <span className={item}>
        <span className="inline-block size-3 rounded-sm border-2" style={{ borderColor: CENTRAL }} />
        central node (most supported links)
      </span>
      {detailed ? (
        <>
          <span className={item}>
            <svg width="34" height="10" aria-hidden>
              <line x1="0" y1="5" x2="34" y2="5" stroke={NEUTRAL} strokeWidth="2" />
            </svg>
            dataset provides indicator
          </span>
          <span className={item}>
            <svg width="34" height="10" aria-hidden>
              <line x1="0" y1="5" x2="34" y2="5" stroke={NEUTRAL} strokeWidth="1.5" strokeDasharray="3 4" />
            </svg>
            joined on country × year
          </span>
        </>
      ) : null}
    </div>
  );
}
