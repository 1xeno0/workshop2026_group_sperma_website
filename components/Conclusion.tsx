import type { DatasetMeta, Graph, Hypothesis } from "@/lib/types";
import { fmtInt, fmtP, fmtR, strength } from "./format";
import { VerdictBadge, card } from "./ui";

export function Conclusion({
  graph,
  hypotheses,
  datasets,
}: {
  graph: Graph;
  hypotheses: Hypothesis[];
  datasets: DatasetMeta[];
}) {
  const label = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
  const supported = hypotheses.filter((h) => h.supported);
  const rejected = hypotheses.filter((h) => !h.supported);
  const byStrength = [...hypotheses].sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  const strongest = byStrength[0];
  const weakest = byStrength[byStrength.length - 1];
  const indicators = graph.nodes
    .filter((n) => n.kind === "indicator")
    .sort((a, b) => (b.degree ?? 0) - (a.degree ?? 0));
  const central = graph.nodes.find((n) => n.id === graph.central_node);
  const byN = [...hypotheses].sort((a, b) => a.n - b.n);
  const fewest = byN[0];
  const most = byN[byN.length - 1];
  const countryCounts = datasets.map((d) => d.coverage.countries);
  const maxCountries = Math.max(...countryCounts);
  const minCountries = Math.min(...countryCounts);

  return (
    <div className="flex flex-col gap-6">
      <div className={`${card} flex flex-col gap-3 text-zinc-700 dark:text-zinc-300`}>
        <p className="text-lg">
          <strong className="text-green-700 dark:text-green-400">{supported.length}</strong> of {hypotheses.length}{" "}
          hypotheses are supported by the data
          {rejected.length ? (
            <>
              , <strong className="text-red-700 dark:text-red-400">{rejected.length}</strong>{" "}
              {rejected.length === 1 ? "is" : "are"} not (
              {rejected.map((h) => h.id).join(", ")})
            </>
          ) : null}
          .
        </p>
        {strongest ? (
          <p>
            The strongest link is <strong>{strongest.id}</strong> ({label(strongest.source)} → {label(strongest.target)}
            , r = {fmtR(strongest.r)}, a {strength(strongest.r)} relationship)
            {weakest && weakest !== strongest ? (
              <>
                ; the weakest is <strong>{weakest.id}</strong> ({label(weakest.source)} → {label(weakest.target)}, r ={" "}
                {fmtR(weakest.r)})
              </>
            ) : null}
            .
          </p>
        ) : null}
        {central ? (
          <p>
            The <strong className="text-amber-600 dark:text-amber-400">central node</strong> of the graph is{" "}
            <strong>{central.label}</strong>: it takes part in {central.degree ?? 0} supported hypotheses, more than
            any other indicator. Ranking by supported links:{" "}
            {indicators.map((n, i) => (
              <span key={n.id}>
                {i ? ", " : ""}
                {n.label} ({n.degree ?? 0})
              </span>
            ))}
            .
          </p>
        ) : null}
      </div>

      <div className={`${card} overflow-x-auto p-0`}>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3">Edge</th>
              <th className="px-4 py-3">Connection</th>
              <th className="px-4 py-3">Expected</th>
              <th className="px-4 py-3 text-right">r</th>
              <th className="px-4 py-3 text-right">R²</th>
              <th className="px-4 py-3 text-right">p</th>
              <th className="px-4 py-3 text-right">n</th>
              <th className="px-4 py-3">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {hypotheses.map((h) => (
              <tr key={h.id}>
                <td className="px-4 py-2.5 font-mono font-semibold">
                  <a href={`#hyp-${h.id}`} className="hover:underline">
                    {h.id}
                  </a>
                </td>
                <td className="px-4 py-2.5">
                  {label(h.source)} → {label(h.target)}
                </td>
                <td className="px-4 py-2.5 font-mono">{h.expected_sign}</td>
                <td className="px-4 py-2.5 text-right font-mono">{fmtR(h.r)}</td>
                <td className="px-4 py-2.5 text-right font-mono">{h.r2.toFixed(2)}</td>
                <td className="px-4 py-2.5 text-right font-mono">{fmtP(h.p)}</td>
                <td className="px-4 py-2.5 text-right font-mono">{fmtInt(h.n)}</td>
                <td className="px-4 py-2.5">
                  <VerdictBadge supported={h.supported} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={card}>
        <h3 className="text-base font-semibold">Limitations</h3>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
          <li>
            <strong>Correlation is not causation.</strong> An arrow means “moves together in the direction we
            expected”, not “causes”. Third factors (education, institutions, geography, history) can drive both ends.
          </li>
          <li>
            <strong>Snapshot, not trend.</strong> Each test compares countries with each other (one point per country,
            its latest year with data). It shows that richer countries differ from poorer ones, not that a country
            changes the same way as it gets richer — and the “latest year” is not the same for every country.
          </li>
          {fewest && most && datasets.length ? (
            <li>
              <strong>Coverage gaps.</strong> The datasets cover between {fmtInt(minCountries)} and{" "}
              {fmtInt(maxCountries)} countries, but a country only enters a test if both of its indicators exist: n
              ranges from {fmtInt(fewest.n)} ({fewest.id}) to {fmtInt(most.n)} ({most.id}). Missing data is not random
              — small and poorer countries tend to report less.
            </li>
          ) : null}
          <li>
            <strong>Poverty comes from household surveys.</strong> The World Bank PIP estimates exist only in survey
            years (or are inter-/extrapolated between them) and mix income- and consumption-based surveys, so poverty
            values are sparser and less comparable than the other indicators.
          </li>
          <li>
            <strong>Averages hide inequality within countries.</strong> National per-capita values say nothing about
            how income, energy or emissions are distributed inside a country.
          </li>
          <li>
            <strong>Simple models.</strong> Each hypothesis is tested with one main relationship (plus a log or
            quadratic shape where stated); we do not control for all other variables at once.
          </li>
        </ul>
      </div>
    </div>
  );
}
