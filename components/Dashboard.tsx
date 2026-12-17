"use client";

import { useEffect, useState } from "react";
import { API_BASE, getDatasets, getGraph, getHypotheses } from "@/lib/api";
import type { DatasetMeta, Graph, Hypothesis } from "@/lib/types";
import { DatasetCard } from "./DatasetCard";
import { GraphView } from "./GraphView";
import { HypothesisPanel } from "./HypothesisPanel";
import { Conclusion } from "./Conclusion";
import { Section, card } from "./ui";

type Data = { datasets: DatasetMeta[]; hypotheses: Hypothesis[]; graph: Graph };
type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: Data };

export function Dashboard() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getDatasets(), getHypotheses(), getGraph()])
      .then(([datasets, hypotheses, graph]) => {
        if (!cancelled) setState({ status: "ready", data: { datasets, hypotheses, graph } });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: "error", message: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (state.status === "loading") return <Loading />;
  if (state.status === "error")
    return (
      <ApiError
        message={state.message}
        onRetry={() => {
          setState({ status: "loading" });
          setAttempt((a) => a + 1);
        }}
      />
    );

  const { datasets, hypotheses, graph } = state.data;
  const nodeLabel = new Map(graph.nodes.map((n) => [n.id, n.label]));
  const hypById = new Map(hypotheses.map((h) => [h.id, h]));

  return (
    <div className="flex flex-col gap-16">
      <Section
        id="datasets"
        title="1 · The five datasets"
        intro="All data comes from Our World in Data. Each dataset was cleaned by one group member: only real countries (ISO-3 codes), years from 1990 on, one value per country and year."
      >
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {datasets.map((d) => (
            <DatasetCard key={d.id} dataset={d} hypotheses={hypById} />
          ))}
        </div>
      </Section>

      <Section
        id="graph"
        title="2 · Graph view: how everything connects"
        intro="Read it from left to right: every dataset is linked through the shared key (country ISO-3 code × year), each dataset provides one or two indicators, and arrows between indicators are our hypotheses. Hover or tap anything for a plain-English explanation."
      >
        <GraphView graph={graph} hypotheses={hypotheses} datasets={datasets} />
      </Section>

      <Section
        id="hypotheses"
        title="3 · Hypotheses, one by one"
        intro="Each panel states the claim, how we tested it, the numbers, and a scatter plot of the underlying country-year data. Hover a dot to see the country."
      >
        <div className="grid gap-6 xl:grid-cols-2">
          {hypotheses.map((h) => (
            <HypothesisPanel
              key={h.id}
              hypothesis={h}
              sourceLabel={nodeLabel.get(h.source) ?? h.source}
              targetLabel={nodeLabel.get(h.target) ?? h.target}
            />
          ))}
        </div>
      </Section>

      <Section id="conclusion" title="4 · Conclusion" intro="What the connections tell us, derived directly from the results above.">
        <Conclusion graph={graph} hypotheses={hypotheses} datasets={datasets} />
      </Section>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <p className="text-zinc-600 dark:text-zinc-400">
        <span className="mr-2 inline-block size-3 animate-pulse rounded-full bg-blue-500 align-middle" />
        Loading data from the API at <code className="font-mono">{API_BASE}</code>…
      </p>
      <div className="grid gap-5 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${card} h-48 animate-pulse`} />
        ))}
      </div>
      <div className={`${card} h-96 animate-pulse`} />
    </div>
  );
}

function ApiError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-300 bg-red-50 p-6 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
    >
      <h2 className="text-lg font-semibold">API not reachable</h2>
      <p className="mt-2">
        The website could not load data from <code className="font-mono">{API_BASE}</code>. Start the API in the data
        repository with:
      </p>
      <pre className="mt-3 overflow-x-auto rounded-lg bg-zinc-900 p-3 font-mono text-sm text-zinc-100">
        .venv/bin/uvicorn api.server:app --port 8000
      </pre>
      <p className="mt-3 text-sm opacity-80">Details: {message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-full bg-red-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500"
      >
        Try again
      </button>
    </div>
  );
}
