import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <div className="min-h-screen bg-base text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <span className="text-xl font-bold tracking-tight">
            Qless<span className="text-accent">.</span>
          </span>
          <nav className="flex flex-wrap items-center justify-end gap-2 text-sm font-medium sm:gap-3">
            <Link
              href="/login"
              className="whitespace-nowrap rounded-lg border border-line px-3 py-2 hover:border-accent hover:text-accent sm:px-4"
            >
              Business login
            </Link>
            <Link
              href="/signup"
              className="whitespace-nowrap rounded-lg bg-accent px-3 py-2 text-white hover:opacity-90 sm:px-4"
            >
              Create business
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">
          Walk-in queues and appointments, without the paper list
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          Take a ticket from your phone. We text you when it’s your turn.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink-muted">
          Customers scan a code, join from their phone, and watch their place
          update live — while staff run the whole queue from one dashboard.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-ink px-6 py-3 font-semibold text-[var(--color-base)] hover:opacity-90"
          >
            Business sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-xl border border-line bg-surface px-6 py-3 font-semibold hover:border-accent hover:text-accent"
          >
            Create your business
          </Link>
        </div>

        <section aria-label="Product preview" className="mt-16">
          <h2 className="text-lg font-bold">See it in action</h2>
          <p className="mt-1 text-sm text-ink-muted">
            What customers and staff see, side by side.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
                Customer ticket
              </p>
              <div className="mx-auto mt-4 max-w-xs rounded-2xl border border-line bg-base p-5 text-center">
                <p className="text-sm text-ink-muted">You are number</p>
                <p className="mt-1 text-5xl font-bold tracking-tight">3</p>
                <p className="mt-2 text-sm font-medium text-accent">
                  About 12 minutes away
                </p>
                <div
                  className="mt-4 h-2 overflow-hidden rounded-full bg-line"
                  aria-hidden="true"
                >
                  <div className="h-full w-2/3 rounded-full bg-accent" />
                </div>
                <p className="mt-3 text-xs text-ink-muted">
                  Ticket A14 · barbershop queue
                </p>
              </div>
              <p className="mt-4 text-sm leading-6 text-ink-muted">
                Position and wait update live on the customer’s phone — no
                refresh, no app download.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
                Staff queue board
              </p>
              <div className="mt-4 rounded-2xl border border-line bg-base p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Now serving · A12</p>
                  <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">
                    Call next
                  </span>
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  {[
                    ["A13", "Amara", "waiting"],
                    ["A14", "Jon", "waiting"],
                    ["A15", "Priya", "waiting"],
                  ].map(([ticket, name, status]) => (
                    <li
                      key={ticket}
                      className="flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2"
                    >
                      <span className="font-semibold">
                        {ticket} <span className="font-normal text-ink-muted">· {name}</span>
                      </span>
                      <span className="text-xs text-ink-muted">{status}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-4 text-sm leading-6 text-ink-muted">
                Staff call the next customer, skip no-shows, or cancel tickets —
                all from one dashboard.
              </p>
            </div>
          </div>
        </section>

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
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-5 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>Qless — skip the line, keep your spot.</span>
          <span>For barbershops, salons, clinics and repair shops.</span>
        </div>
      </footer>
    </div>
  );
}
