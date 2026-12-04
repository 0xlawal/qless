import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <div className="min-h-screen bg-base text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="text-xl font-bold tracking-tight">
            Qless<span className="text-accent">.</span>
          </span>
          <nav className="flex items-center gap-3 text-sm font-medium">
            <Link
              href="/login"
              className="rounded-lg border border-line px-4 py-2 hover:border-accent hover:text-accent"
            >
              Business login
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-accent px-4 py-2 text-white hover:opacity-90"
            >
              Create business
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">
          Queue management for service businesses
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          Join the queue. Know your place. Spend your waiting time better.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink-muted">
          Qless lets customers scan a code, join a business queue from their
          phone, and watch their position update live — while staff run the
          whole queue from one dashboard.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="rounded-xl bg-ink px-6 py-3 font-semibold text-[var(--color-base)] hover:opacity-90"
          >
            Open the dashboard
          </Link>
          <Link
            href="https://github.com/0xlawal/qless"
            className="rounded-xl border border-line bg-surface px-6 py-3 font-semibold hover:border-accent hover:text-accent"
          >
            View on GitHub
          </Link>
        </div>

        <section className="mt-16 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Walk-in queues",
              body: "FIFO ordering, ticket numbers, skip / cancel / call-next — all validated server-side.",
            },
            {
              title: "Live tickets",
              body: "Customers see position and approximate wait update in realtime. No refresh needed.",
            },
            {
              title: "Business insight",
              body: "Daily volume, average wait, cancellations — computed from real queue records.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-line bg-surface p-6"
            >
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-muted">{f.body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5 text-sm text-ink-muted">
          <span>Qless — skip the line, keep your spot.</span>
          <span>Built with Next.js + Supabase.</span>
        </div>
      </footer>
    </div>
  );
}
