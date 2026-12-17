# Global development & sustainability — website

Project page for the Workshop 2026 project (Option B). It shows five Our World in Data datasets joined on
**country ISO-3 × year**, a graph of datasets → indicators → hypothesis arrows (H1–H5), one panel per hypothesis
with a scatter plot, and a conclusion derived from the results.

All data comes from the FastAPI backend in the data repository (`workshop2026_group_sperma`); the page fetches it
in the browser, so nothing is baked in at build time.

## Run it

1. Start the API in the **data** repository:

   ```bash
   .venv/bin/uvicorn api.server:app --port 8000
   ```

2. Start the website here:

   ```bash
   npm install
   npm run dev
   ```

3. Open <http://localhost:3000>. If the API is not running, the page shows an "API not reachable" message with the
   command above.

The API address defaults to `http://localhost:8000`; override it with `NEXT_PUBLIC_API_URL` (see `.env.example`).

## Page sections

| Section | API endpoint(s) | Component |
|---|---|---|
| Datasets (cards with indicators, coverage, source + raw data links, license, hypotheses) | `/api/datasets`, `/api/hypotheses` | `components/DatasetCard.tsx` |
| Graph view (join key → datasets → indicators, hypothesis arrows, Simple/Detailed toggle, hover explanations) | `/api/graph`, `/api/hypotheses` | `components/GraphView.tsx` |
| Hypothesis panels (claim, method, r / R² / p / n / β, verdict, scatter plot colored by region) | `/api/hypotheses`, `/api/hypotheses/{id}/points` | `components/HypothesisPanel.tsx`, `components/ScatterPlot.tsx` |
| Conclusion (results table, central node, limitations) | same data as above | `components/Conclusion.tsx` |

`components/Dashboard.tsx` loads the data and handles the loading and error states. Types and fetchers live in
`lib/types.ts` and `lib/api.ts`. Charts are hand-built SVG; there are no chart libraries.

### Reading the graph

- Green solid arrow = hypothesis supported, red dashed arrow = not supported.
- Arrow thickness grows with |r|; the label shows the signed r (and the expected sign in Detailed mode).
- The amber node is the **central node**, the indicator with the most supported links.
- **Simple** shows only indicators and hypothesis arrows, each with a one-line explanation. **Detailed** adds the
  join key, the datasets and the statistics.

## Checks

```bash
npm run lint
npm run build
```
