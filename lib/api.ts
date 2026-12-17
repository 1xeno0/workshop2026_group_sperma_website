import type { DatasetMeta, Graph, Hypothesis, PanelRow, ScatterPoint } from "@/lib/types";

// Requests go to this site's own /api/*, which next.config.ts rewrites (proxies) to the Flask API at API_URL.
// Same origin, so it works from an HTTPS deployment even when the API itself is plain http.
async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status} ${res.statusText}`);
  return (await res.json()) as T;
}

export const getDatasets = () => getJson<DatasetMeta[]>("/api/datasets");
export const getDataset = (id: string) =>
  getJson<{ meta: DatasetMeta; records: Record<string, number | string | null>[] }>(`/api/datasets/${encodeURIComponent(id)}`);
export const getPanel = (year?: number) =>
  getJson<PanelRow[]>(year === undefined ? "/api/panel" : `/api/panel?year=${year}`);
export const getHypotheses = () => getJson<Hypothesis[]>("/api/hypotheses");
export const getHypothesisPoints = (id: Hypothesis["id"] | string) =>
  getJson<ScatterPoint[]>(`/api/hypotheses/${encodeURIComponent(id)}/points`);
export const getGraph = () => getJson<Graph>("/api/graph");
export const getHealth = () => getJson<{ status: string; datasets: string[] }>("/api/health");
