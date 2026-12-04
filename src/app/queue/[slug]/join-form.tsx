"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiPublicClient } from "@/lib/api-client";
import { friendlyQueueError } from "@/lib/queue-errors";

export interface PublicService {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
}

export function JoinForm({
  businessId,
  businessName,
  queueOpen,
  services,
}: {
  businessId: string;
  businessName: string;
  queueOpen: boolean;
  services: PublicService[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // One key per page load: accidental double-taps return the same ticket.
  const idemKey = useRef<string>(crypto.randomUUID());

  if (!queueOpen) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-lg font-semibold">Queue paused</p>
        <p className="mt-2 text-sm text-ink-muted">
          {businessName} has temporarily paused new entries. Please check back
          soon.
        </p>
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-lg font-semibold">No services available</p>
        <p className="mt-2 text-sm text-ink-muted">
          This business hasn&apos;t added any bookable services yet.
        </p>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !serviceId || loading) return;
    setError(null);
    setLoading(true);
    try {
      const ticket = await apiPublicClient<{ access_token: string }>(
        "/api/public/join",
        {
          method: "POST",
          body: {
            businessId,
            serviceId,
            displayName: trimmed,
            idempotencyKey: idemKey.current,
          },
        },
      );
      router.push(`/ticket/${ticket.access_token}`);
    } catch (err) {
      setError(
        friendlyQueueError(err instanceof Error ? err.message : "Join failed."),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-line bg-surface p-6 sm:p-8"
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="join-service" className="text-sm font-medium">
            Service
          </label>
          <select
            id="join-service"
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
        <div>
          <label htmlFor="join-name" className="text-sm font-medium">
            Your name
          </label>
          <input
            id="join-name"
            type="text"
            required
            maxLength={60}
            autoComplete="off"
            placeholder="e.g. Adaeze"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
          <p className="mt-1 text-xs text-ink-muted">
            Your name appears on the shop screen so staff can call you.
          </p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Joining…" : "Join the queue"}
        </button>
      </div>
    </form>
  );
}
