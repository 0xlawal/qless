import { TicketView, type TicketData } from "./ticket-view";

export const dynamic = "force-dynamic";

async function fetchTicket(token: string): Promise<TicketData | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const res = await fetch(`${url}/rest/v1/rpc/get_ticket`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_token: token }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as TicketData;
}

export default async function TicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const ticket = await fetchTicket(token);

  if (!ticket) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="text-2xl font-bold">Ticket not found</h1>
        <p className="mt-2 text-sm text-ink-muted">
          This link looks invalid or expired. Ask the business for a fresh
          queue link.
        </p>
      </div>
    );
  }

  return <TicketView token={token} initial={ticket} />;
}
