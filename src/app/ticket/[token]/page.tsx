export const dynamic = "force-dynamic";

export default async function TicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <p className="text-sm font-semibold uppercase tracking-widest text-accent">
        Your ticket
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">Q-····</h1>
      <p className="mt-2 font-mono text-xs text-ink-muted break-all">{token}</p>
      <p className="mt-4 text-ink-muted">
        Live position and wait estimate arrive with realtime (Phase 4).
      </p>
    </div>
  );
}
