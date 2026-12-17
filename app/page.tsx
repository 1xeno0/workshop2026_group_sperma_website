import { Dashboard } from "@/components/Dashboard";

const NAV = [
  ["#datasets", "Datasets"],
  ["#graph", "Graph"],
  ["#hypotheses", "Hypotheses"],
  ["#conclusion", "Conclusion"],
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
        <header className="flex max-w-4xl flex-col gap-4">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            Option B · Data science workshop 2026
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
        </header>

        <Dashboard />
      </main>

      <footer className="border-t border-zinc-200 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        Data: Our World in Data (CC BY 4.0) and sources cited per dataset. Website built with Next.js.
      </footer>
    </div>
  );
}
