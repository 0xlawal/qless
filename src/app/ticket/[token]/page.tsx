import { apiPublic } from "@/lib/api-server";
import { TicketView, type TicketData } from "./ticket-view";

export const dynamic = "force-dynamic";

async function fetchTicket(token: string): Promise<TicketData | null> {
  try {
    return await apiPublic<TicketData>(
      `/api/public/ticket/${encodeURIComponent(token)}`,
    );
  } catch {
    return null;
  }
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
