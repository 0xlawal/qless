"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Visible in server logs; never shown to customers beyond the digest.
    console.error("Qless route error:", error);
  }, [error]);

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
        <p className="text-sm font-semibold uppercase tracking-widest text-danger">
          Something went wrong
        </p>
        <h1 className="mt-2 text-2xl font-bold">
          We hit a snag loading this page
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Your place in any queue is safe — this is just a display problem.
          Try again, and if it keeps happening contact the business directly.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={reset}
            className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-[var(--color-base)] hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold hover:border-accent hover:text-accent"
          >
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
