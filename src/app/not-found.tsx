import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-base text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-5xl px-6 py-4">
          <Link href="/" className="text-xl font-bold tracking-tight">
            Qless<span className="text-accent">.</span>
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <p className="font-mono text-6xl font-bold text-line dark:text-[#232d47]">404</p>
        <h1 className="mt-4 text-2xl font-bold">This page slipped the queue</h1>
        <p className="mt-2 text-sm text-ink-muted">
          The link you followed doesn&apos;t exist, or the business removed
          it. If you scanned a QR code, ask the shop for a fresh one.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-[var(--color-base)] hover:opacity-90"
          >
            Back to home
          </Link>
          <Link
            href="/dashboard"
            className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold hover:border-accent hover:text-accent"
          >
            Open dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
