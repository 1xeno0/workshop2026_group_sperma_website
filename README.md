# Global development & sustainability — website

Project page for the Workshop 2026 project (Option B). It shows five Our World in Data datasets joined on
**country ISO-3 × year**, a graph of datasets → indicators → hypothesis arrows (H1–H5), one panel per hypothesis
with a scatter plot, and a conclusion derived from the results.

All data comes from the Flask backend in the data repository (`workshop2026_group_sperma`). The browser calls this
site's own `/api/*`, and Next.js proxies it (rewrite in `next.config.ts`) to the Flask API at `API_URL`. The proxy runs
server-side, so the API can be plain `http://` while the site is served over HTTPS, and no CORS setup is needed.

## Run it

1. Start the API in the **data** repository:

   ```bash
   python3 api.py   # http://localhost:7788
   ```

2. Configure the API address and start the website here:

   ```bash
   cp .env.example .env.local   # API_URL=http://localhost:7788
   npm install
   npm run dev
   ```

3. Open <http://localhost:3000>. If the API is not running, the page shows an "API not reachable" message with the
   command above.

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `API_URL` | `http://localhost:7788` | Flask API that `/api/*` is proxied to, no trailing slash. Read by `next.config.ts` at build time, so changing it requires a rebuild/redeploy. |

## Hosting (Vercel + API on your own server)

1. On the server, in the data repo: `HOST=0.0.0.0 python3 api.py` and open port 7788 in the firewall.
   Check `http://<server-ip>:7788/api/health`.
2. Vercel → Project → Settings → Environment Variables: `API_URL=http://<server-ip>:7788` (Production + Preview).
3. Redeploy (Deployments → ⋯ → Redeploy). Check `https://<your-site>.vercel.app/api/health` returns `{"status":"ok",…}`.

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
