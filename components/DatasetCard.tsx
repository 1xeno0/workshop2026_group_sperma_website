import type { DatasetMeta, Hypothesis } from "@/lib/types";
import { fmtInt } from "./format";
import { ExternalLink, Stat, card } from "./ui";

export function DatasetCard({
  dataset: d,
  hypotheses,
}: {
  dataset: DatasetMeta;
  hypotheses: Map<string, Hypothesis>;
}) {
  return (
    <article className={`${card} flex flex-col gap-4`}>
      <header>
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-blue-600 px-2 py-0.5 font-mono text-xs font-bold text-white">
            {d.id.toUpperCase()}
          </span>
          <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{d.folder}</span>
        </div>
        <h3 className="mt-2 text-lg font-semibold leading-snug">{d.name}</h3>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{d.description}</p>
      </header>

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Indicators</h4>
        <ul className="mt-1.5 flex flex-col gap-2">
          {d.indicators.map((ind) => (
            <li key={ind.key} className="text-sm">
              <span className="font-medium">{ind.label}</span>{" "}
              <span className="text-zinc-500 dark:text-zinc-400">({ind.unit})</span>
              <code className="ml-1 rounded bg-zinc-100 px-1 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {ind.key}
              </code>
              {ind.description ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{ind.description}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Countries" value={fmtInt(d.coverage.countries)} />
        <Stat label="Years" value={`${d.coverage.year_min}–${d.coverage.year_max}`} />
        <Stat label="Rows" value={fmtInt(d.coverage.rows)} hint="country-year rows after cleaning" />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-sm">
        <span className="text-zinc-500 dark:text-zinc-400">Feeds:</span>
        {d.hypotheses.map((hid) => {
          const h = hypotheses.get(hid);
          const tone =
            h === undefined
              ? "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
              : h.supported
                ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
          return (
            <a
              key={hid}
              href={`#hyp-${hid}`}
              title={h ? `${h.title} — ${h.supported ? "supported" : "not supported"}` : hid}
              className={`rounded-full px-2 py-0.5 font-mono text-xs font-semibold ${tone}`}
            >
              {hid}
            </a>
          );
        })}
      </div>

      <footer className="mt-auto flex flex-col gap-1 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800">
        <div>
          Source: <ExternalLink href={d.source_url}>{d.source_name}</ExternalLink>
        </div>
        <div className="break-all">
          Raw data: <ExternalLink href={d.data_url}>{d.data_url.replace(/^https?:\/\//, "")}</ExternalLink>
        </div>
        <div className="text-zinc-500 dark:text-zinc-400">License: {d.license}</div>
      </footer>
    </article>
  );
}
