"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiPublicClient } from "@/lib/api-client";
import { friendlyQueueError } from "@/lib/queue-errors";

export interface BookService {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
}

interface Slot {
  start: string;
  end: string;
  available: boolean;
}

function toLocalDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function BookClient({
  businessId,
  businessName,
  businessSlug,
  services,
}: {
  businessId: string;
  businessName: string;
  businessSlug: string;
  services: BookService[];
}) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [dayOffset, setDayOffset] = useState(0);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ start: string; service: string } | null>(null);

  const day = new Date();
  day.setDate(day.getDate() + dayOffset);
  const dayStr = toLocalDay(day);

  useEffect(() => {
    if (!serviceId) return;
    let cancelled = false;
    async function load() {
      setLoadingSlots(true);
      setSlotError(null);
      setSelected(null);
      try {
        const res = await apiPublicClient<{ slots: Slot[] }>(
          `/api/public/availability?businessId=${businessId}&serviceId=${serviceId}&day=${dayStr}`,
        );
        if (cancelled) return;
        setSlots(res.slots ?? []);
      } catch (e) {
        if (cancelled) return;
        setSlotError(
          friendlyQueueError(e instanceof Error ? e.message : "Load failed."),
        );
      }
      setLoadingSlots(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [businessId, serviceId, dayOffset, dayStr]);

  async function book() {
    if (!selected || !name.trim() || booking) return;
    setError(null);
    setBooking(true);
    try {
      const res = await apiPublicClient<{ start_time: string }>(
        "/api/public/book",
        {
          method: "POST",
          body: {
            businessId,
            serviceId,
            displayName: name.trim(),
            start: selected,
          },
        },
      );
      const svc = services.find((sv) => sv.id === serviceId);
      setDone({
        start: res.start_time,
        service: svc?.name ?? "Service",
      });
    } catch (e) {
      setError(
        friendlyQueueError(e instanceof Error ? e.message : "Booking failed."),
      );
    } finally {
      setBooking(false);
    }
  }

  if (services.length === 0) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-ink-muted">
        No bookable services right now.
      </p>
    );
  }

  if (done) {
    const when = new Date(done.start);
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-success">
          Booked
        </p>
        <h2 className="mt-2 text-2xl font-bold">{done.service}</h2>
        <p className="mt-2 text-ink-muted">
          {when.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}{" "}
          at{" "}
          {when.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
        <p className="mt-2 text-sm text-ink-muted">
          Show this screen or your name at {businessName}.
        </p>
        <Link
          href={`/queue/${businessSlug}`}
          className="mt-6 inline-block rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-[var(--color-base)] hover:opacity-90"
        >
          Back to queue page
        </Link>
      </div>
    );
  }

  const free = slots.filter((s) => s.available);

  return (
    <div className="rounded-2xl border border-line bg-surface p-6">
      <div>
        <label htmlFor="book-service" className="text-sm font-medium">
          Service
        </label>
        <select
          id="book-service"
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent"
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · ~{s.duration_minutes} min
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <p className="text-sm font-medium">Day</p>
        <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
          {Array.from({ length: 7 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() + i);
            return (
              <button
                key={i}
                onClick={() => setDayOffset(i)}
                className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  dayOffset === i
                    ? "border-accent bg-blue-50 text-accent"
                    : "border-line text-ink-muted hover:border-accent"
                }`}
              >
                {d.toLocaleDateString("en-GB", { weekday: "short" })}
                <br />
                {d.toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                })}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <p className="text-sm font-medium">Available times</p>
        {loadingSlots ? (
          <p className="mt-2 text-sm text-ink-muted">Loading slots…</p>
        ) : slotError ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {slotError}
          </p>
        ) : free.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            No free slots this day — try another day.
          </p>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) =>
              s.available ? (
                <button
                  key={s.start}
                  onClick={() => setSelected(s.start)}
                  className={`rounded-lg border px-2 py-2 text-sm font-semibold ${
                    selected === s.start
                      ? "border-accent bg-blue-50 text-accent"
                      : "border-line hover:border-accent"
                  }`}
                >
                  {new Date(s.start).toLocaleTimeString("en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </button>
              ) : null,
            )}
          </div>
        )}
      </div>

      {selected && (
        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="book-name" className="text-sm font-medium">
            Your name
          </label>
          <input
            id="book-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="e.g. Adaeze"
            className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
          {error && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {error}
            </p>
          )}
          <button
            onClick={book}
            disabled={booking || !name.trim()}
            className="mt-3 w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {booking ? "Booking…" : "Confirm booking"}
          </button>
        </div>
      )}
    </div>
  );
}
