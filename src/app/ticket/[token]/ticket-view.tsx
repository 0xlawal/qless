"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { apiPublicClient } from "@/lib/api-client";
import { friendlyQueueError } from "@/lib/queue-errors";

export interface TicketData {
  id: string;
  ticket_number: string;
  status: string;
  display_name: string;
  created_at: string;
  business_name: string;
  business_slug: string;
  service_name: string;
  service_duration_minutes: number;
  position: number | null;
  estimated_wait_minutes: number | null;
}

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  WAITING: { label: "Waiting in queue", className: "bg-blue-50 text-accent" },
  CALLED: { label: "You're being called!", className: "bg-amber-50 text-warning" },
  SERVING: { label: "Being served", className: "bg-purple-50 text-purple-700" },
  COMPLETED: { label: "Completed", className: "bg-green-50 text-success" },
  SKIPPED: { label: "Skipped — ask staff to rejoin", className: "bg-gray-100 text-ink-muted" },
  CANCELLED: { label: "Cancelled", className: "bg-red-50 text-danger" },
};

export function TicketView({
  token,
  initial,
}: {
  token: string;
  initial: TicketData;
}) {
  const [ticket, setTicket] = useState<TicketData>(initial);
  const [live, setLive] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await apiPublicClient<TicketData>(
        `/api/public/ticket/${encodeURIComponent(token)}`,
      );
      setTicket(data);
    } catch {
      // Keep last known ticket on transient failures.
    }
  }, [token]);

  // Realtime subscription for this ticket. No fetch on mount: the server
  // already rendered fresh ticket data into `initial`, and the poll +
  // refocus refetch below reconcile anything newer.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`ticket-${ticket.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "queue_entries",
          filter: `id=eq.${ticket.id}`,
        },
        () => refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "queue_entries" },
        () => refresh(), // positions shift when others move — recompute.
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    // Reconcile on reconnect / refocus in case events were missed.
    // Plus a 15s fallback poll: RLS hides a row after its final
    // transition, so the last realtime event may never arrive.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    const poll = setInterval(refresh, 15000);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function cancel() {
    if (!confirm("Cancel your place in the queue?")) return;
    setCancelling(true);
    setNotice(null);
    try {
      await apiPublicClient(
        `/api/public/ticket/${encodeURIComponent(token)}/cancel`,
        { method: "POST" },
      );
      await refresh();
    } catch (e) {
      setNotice(
        friendlyQueueError(e instanceof Error ? e.message : "Cancel failed."),
      );
    } finally {
      setCancelling(false);
    }
  }

  const status = STATUS_LABEL[ticket.status] ?? {
    label: ticket.status,
    className: "bg-gray-100 text-ink-muted",
  };
  const cancellable = ticket.status === "WAITING" || ticket.status === "CALLED";

  return (
    <div className="mx-auto max-w-md px-6 py-10">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Qless<span className="text-accent">.</span>
        </Link>
        <span className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span
            aria-hidden
            className={`h-2 w-2 rounded-full ${live ? "bg-success" : "bg-warning"}`}
          />
          {live ? "Live" : "Reconnecting…"}
        </span>
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
          {ticket.business_name}
        </p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight">
          {ticket.ticket_number}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {ticket.service_name} · {ticket.display_name}
        </p>
        <p
          className={`mx-auto mt-4 w-fit rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
        >
          {status.label}
        </p>

        {ticket.status === "WAITING" && ticket.position != null && (
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-base p-4">
              <p className="text-3xl font-bold">#{ticket.position}</p>
              <p className="mt-1 text-xs text-ink-muted">position</p>
            </div>
            <div className="rounded-xl bg-base p-4">
              <p className="text-3xl font-bold">
                ~{ticket.estimated_wait_minutes ?? 0}
                <span className="text-base font-medium"> min</span>
              </p>
              <p className="mt-1 text-xs text-ink-muted">approx. wait</p>
            </div>
          </div>
        )}

        {ticket.status === "CALLED" && (
          <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm font-medium text-amber-800">
            Please head to the service point now — your ticket was called.
          </p>
        )}
        {ticket.status === "COMPLETED" && (
          <p className="mt-6 text-sm text-ink-muted">
            Thanks for visiting {ticket.business_name}!
          </p>
        )}

        {notice && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {notice}
          </p>
        )}
        {cancellable && (
          <button
            onClick={cancel}
            disabled={cancelling}
            className="mt-6 w-full rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink-muted hover:border-danger hover:text-danger disabled:opacity-50"
          >
            {cancelling ? "Cancelling…" : "Cancel my place"}
          </button>
        )}
      </div>

      <p className="mt-4 text-center text-xs text-ink-muted">
        Bookmark this page — it&apos;s your private ticket link.{" "}
        <Link
          href={`/queue/${ticket.business_slug}`}
          className="underline hover:text-ink"
        >
          Back to {ticket.business_name}
        </Link>
      </p>
    </div>
  );
}
