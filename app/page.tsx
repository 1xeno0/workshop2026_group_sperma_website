import { Dashboard } from "@/components/Dashboard";

const NAV = [
  ["#datasets", "Datasets"],
  ["#graph", "Graph"],
  ["#hypotheses", "Hypotheses"],
  ["#conclusion", "Conclusion"],
] as const;

const REPO = "https://github.com/1xeno0/workshop2026_group_sperma";

// Dataset ownership matched from the data repository's commit history.
const TEAM = [
  { name: "Yauheni Puntus", github: "1xeno0", dataset: "D1 · CO₂ emissions + API", commit: "eb56076e065ff54e0170c03595180246ca843282" },
  { name: "Makar Booyko", github: "mak2906", dataset: "D2 · Energy & renewables", commit: "825f9841c508ef80128162ea41e2bd578ae18035" },
  { name: "Anton Kravchenko", github: "anton20kravchenko19-eng", dataset: "D3 · GDP per capita", commit: "233037da71bea3062cccff7fc70465431861f910" },
  { name: "Oleksandr Bilokon", github: "san4339228", dataset: "D4 · Life expectancy", commit: "60242838cc55d153388456f29b70ebc604d45eea" },
  { name: "Egor Karpechko", github: "Kogorkadrug", dataset: "D5 · Poverty & inequality", commit: "9dee28c27ca21ed8ec88c6611132fbed709754ee" },
] as const;

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <nav className="sticky top-0 z-20 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-5 py-3 text-sm">
          <span className="font-semibold whitespace-nowrap">Workshop 2026 · Group Sperma</span>
          {NAV.map(([href, text]) => (
            <a
              key={href}
              href={href}
              className="whitespace-nowrap text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              {text}
            </a>
          ))}
        </div>
      </nav>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-16 px-5 py-12">
        <header className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_34rem] lg:items-start">
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Data science workshop 2026
            </p>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Global development &amp; sustainability</h1>
            <p className="text-lg text-zinc-600 dark:text-zinc-400">
              Do richer countries live longer, use more energy and emit more CO₂? Does cleaner energy break the link
              between energy use and emissions, and does poverty shorten lives? We combined{" "}
              <strong className="text-zinc-900 dark:text-zinc-100">five open datasets from Our World in Data</strong>{" "}
              into one graph: every dataset is joined on the same key —{" "}
              <strong className="text-zinc-900 dark:text-zinc-100">country (ISO-3 code) × year</strong> — and every
              hypothesis becomes an arrow between two indicators that we test against the data.
            </p>
          </div>

          <aside className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Team</h2>
              <a
                href={REPO}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-700 hover:underline dark:text-blue-400"
              >
                Data repo ↗
              </a>
            </div>
            <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
              {TEAM.map((m) => (
                <li key={m.github} className="flex min-w-0 flex-col gap-0.5 border-t border-zinc-200 py-2.5 dark:border-zinc-800">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{m.name}</span>
                  <a
                    href={`https://github.com/${m.github}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-fit font-mono text-sm text-blue-700 hover:underline dark:text-blue-400"
                  >
                    @{m.github}
                  </a>
                  <span className="text-xs text-zinc-600 dark:text-zinc-300">{m.dataset}</span>
                  <a
                    href={`${REPO}/commit/${m.commit}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-fit font-mono text-xs text-zinc-500 hover:underline dark:text-zinc-400"
                    title="Commit in the data repository"
                  >
                    commit {m.commit.slice(0, 7)} ↗
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </header>

        <Dashboard />
      </main>

      <footer className="border-t border-zinc-200 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        Data: Our World in Data (CC BY 4.0) and sources cited per dataset. Website built with Next.js.
      </footer>
    </div>
  );
}
