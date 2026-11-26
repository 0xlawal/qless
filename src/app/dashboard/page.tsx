export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-2xl font-bold">Business dashboard</h1>
      <p className="mt-2 text-ink-muted">
        Phase 2 milestone — onboarding, services and the live queue board land
        here next. Connect Supabase credentials in{" "}
        <code className="rounded bg-white px-1.5 py-0.5 font-mono text-sm border border-line">
          .env.local
        </code>{" "}
        to continue.
      </p>
    </div>
  );
}
