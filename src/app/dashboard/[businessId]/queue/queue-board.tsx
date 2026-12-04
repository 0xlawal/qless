"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  addWalkIn,
  callNext,
  getQueueSnapshot,
  transitionEntry,
  type QueueActionResult,
  type QueueSnapshot,
} from "./actions";

type Entry = QueueSnapshot["entries"][number];

const STATUS_LABEL: Record<string, string> = {
  WAITING: "Waiting",
  CALLED: "Called",
  SERVING: "Serving",
};

function EntryActions({
  businessId,
  entry,
}: {
  businessId: string;
  entry: Entry;
}) {
  const [, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  async function run(p: Promise<QueueActionResult>) {
    setNotice(null);
    const res = await p;
    if (res.error) setNotice(res.error);
  }

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {entry.status === "WAITING" && (
        <button
          onClick={() =>
            start(() => run(transitionEntry(businessId, entry.id, "CALLED")))
          }
          className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          Call
        </button>
      )}
      {entry.status === "CALLED" && (
        <button
          onClick={() =>
            start(() => run(transitionEntry(businessId, entry.id, "SERVING")))
          }
          className="rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-[var(--color-base)] hover:opacity-90"
        >
          Start serving
        </button>
      )}
      {entry.status === "SERVING" && (
        <button
          onClick={() =>
            start(() =>
              run(transitionEntry(businessId, entry.id, "COMPLETED")),
            )
          }
          className="rounded-lg bg-success px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          Complete
        </button>
      )}
      {(entry.status === "WAITING" || entry.status === "CALLED") && (
        <>
          <button
            onClick={() =>
              start(() => run(transitionEntry(businessId, entry.id, "SKIPPED")))
            }
            className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-warning hover:text-warning"
          >
            Skip
          </button>
          <button
            onClick={() =>
              start(() =>
                run(transitionEntry(businessId, entry.id, "CANCELLED")),
              )
            }
            className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-danger hover:text-danger"
          >
            Cancel
          </button>
        </>
      )}
      {entry.status === "SERVING" && (
        <button
          onClick={() =>
            start(() => run(transitionEntry(businessId, entry.id, "CANCELLED")))
          }
          className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-danger hover:text-danger"
        >
          Cancel
        </button>
      )}
      {notice && (
        <p role="alert" className="w-full text-xs text-danger">
          {notice}
        </p>
      )}
    </div>
  );
}

function WalkInForm({
  businessId,
  services,
}: {
  businessId: string;
  services: QueueSnapshot["services"];
}) {
  const [state, action, pending] = useActionState(
    addWalkIn.bind(null, businessId),
    {} as QueueActionResult,
  );
  return (
    <form
      action={action}
      className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-end"
    >
      <div className="flex-1">
        <label htmlFor="walkin-name" className="text-xs font-medium">
          Customer name
        </label>
        <input
          id="walkin-name"
          name="displayName"
          required
          maxLength={60}
          placeholder="Walk-in name"
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </div>
      <div className="flex-1">
        <label htmlFor="walkin-service" className="text-xs font-medium">
          Service
        </label>
        <select
          id="walkin-service"
          name="serviceId"
          required
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · ~{s.duration_minutes} min
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={pending || services.length === 0}
        className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-[var(--color-base)] hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Adding…" : "Add walk-in"}
      </button>
      {state.error && (
        <p role="alert" className="w-full text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function QueueBoard({
  businessId,
  initial,
}: {
  businessId: string;
  initial: QueueSnapshot;
}) {
  const router = useRouter();
  const [snap, setSnap] = useState<QueueSnapshot>(initial);
  const [calling, setCalling] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [live, setLive] = useState(true);

  // Realtime: any change to this business's queue refreshes the board.
  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      const next = await getQueueSnapshot(businessId);
      if (!cancelled && next) setSnap(next);
      router.refresh();
    }
    refresh();
    const supabase = createClient();
    const channel = supabase
      .channel(`board-${businessId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "queue_entries",
          filter: `business_id=eq.${businessId}`,
        },
        () => refresh(),
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    // Fallback poll: completed/cancelled rows leave the visible set,
    // so their final events may not reach every subscriber.
    const poll = setInterval(refresh, 10000);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [businessId, router]);

  const waiting = snap.entries.filter((e) => e.status === "WAITING");
  const called = snap.entries.filter((e) => e.status === "CALLED");
  const serving = snap.entries.filter((e) => e.status === "SERVING");
  const serviceName = (id: string) =>
    snap.services.find((s) => s.id === id)?.name ?? "Service";

  async function onCallNext() {
    setCalling(true);
    setCallError(null);
    const res = await callNext(businessId);
    if (res.error) setCallError(res.error);
    setCalling(false);
  }

  return (
    <div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          onClick={onCallNext}
          disabled={calling || waiting.length === 0}
          className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
        >
          {calling
            ? "Calling…"
            : waiting.length === 0
              ? "Queue empty"
              : `Call next (${waiting[0].ticket_number})`}
        </button>
        <span className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span
            aria-hidden
            className={`h-2 w-2 rounded-full ${live ? "bg-success" : "bg-warning"}`}
          />
          {live ? "Live" : "Reconnecting…"}
        </span>
        {callError && (
          <p role="alert" className="text-sm text-danger">
            {callError}
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-4 text-sm lg:grid-cols-3">
        {[
          { title: `Waiting (${waiting.length})`, list: waiting },
          { title: `Called (${called.length})`, list: called },
          { title: `Serving (${serving.length})`, list: serving },
        ].map((col) => (
          <section
            key={col.title}
            className="rounded-2xl border border-line bg-surface p-4"
          >
            <h2 className="font-semibold">{col.title}</h2>
            {col.list.length === 0 ? (
              <p className="mt-3 text-ink-muted">—</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {col.list.map((e) => (
                  <li
                    key={e.id}
                    className="rounded-xl border border-line p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold">
                        {e.ticket_number}
                      </span>
                      <span className="rounded-full bg-base px-2 py-0.5 text-xs font-medium text-ink-muted">
                        {STATUS_LABEL[e.status]}
                      </span>
                    </div>
                    <p className="mt-1 font-medium">{e.display_name}</p>
                    <p className="text-xs text-ink-muted">
                      {serviceName(e.service_id)}
                    </p>
                    <EntryActions businessId={businessId} entry={e} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <div className="mt-8">
        <h2 className="font-semibold">Add walk-in</h2>
        <div className="mt-2">
          <WalkInForm businessId={businessId} services={snap.services} />
        </div>
      </div>
    </div>
  );
}
