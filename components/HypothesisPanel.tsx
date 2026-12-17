import type { Hypothesis } from "@/lib/types";
import { fmtInt, fmtNum, fmtP, fmtR } from "./format";
import { ScatterPlot } from "./ScatterPlot";
import { Stat, VerdictBadge, card } from "./ui";

export function HypothesisPanel({
  hypothesis: h,
  sourceLabel,
  targetLabel,
}: {
  hypothesis: Hypothesis;
  sourceLabel: string;
  targetLabel: string;
}) {
  return (
    <article id={`hyp-${h.id}`} className={`${card} flex scroll-mt-20 flex-col gap-4`}>
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-zinc-900 px-2 py-0.5 font-mono text-sm font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
            {h.id}
          </span>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            {sourceLabel} → {targetLabel}
          </span>
          <span className="ml-auto">
            <VerdictBadge supported={h.supported} />
          </span>
        </div>
        <h3 className="text-lg font-semibold leading-snug">{h.title}</h3>
        <p className="text-zinc-700 dark:text-zinc-300">
          <span className="font-medium">Claim:</span> {h.claim}
        </p>
      </header>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        <Stat label="Expected" value={h.expected_sign} />
        <Stat label="r" value={fmtR(h.r)} hint="Pearson correlation on the plotted scale" />
        <Stat label="R²" value={h.r2.toFixed(2)} hint="share of variation explained" />
        <Stat label="p" value={fmtP(h.p)} />
        <Stat label="n" value={fmtInt(h.n)} hint="observations (countries) in the test" />
        <Stat label="β" value={h.beta === null ? "–" : fmtNum(h.beta, 3)} hint="regression coefficient" />
      </div>

      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        <span className="font-medium text-zinc-800 dark:text-zinc-200">Method:</span> {h.method}
      </p>

      <ScatterPlot hypothesis={h} />

      <div
        className={`rounded-xl border-l-4 p-3 text-sm ${
          h.supported
            ? "border-green-600 bg-green-50 text-green-950 dark:bg-green-950/30 dark:text-green-100"
            : "border-red-600 bg-red-50 text-red-950 dark:bg-red-950/30 dark:text-red-100"
        }`}
      >
        <p className="font-semibold">{h.verdict}</p>
        <p className="mt-1 opacity-90">{h.plain_summary}</p>
      </div>
    </article>
  );
}
