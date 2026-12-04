"use client";

import { useActionState, useState, useTransition } from "react";
import {
  createService,
  deleteService,
  toggleQueue,
  toggleService,
  type ActionResult,
} from "./actions";

export interface ServiceRow {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  is_active: boolean;
}

export function AddServiceForm({ businessId }: { businessId: string }) {
  const [state, action, pending] = useActionState(
    createService.bind(null, businessId),
    {} as ActionResult,
  );

  return (
    <form action={action} className="mt-4 grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <div>
          <label htmlFor="svc-name" className="text-sm font-medium">
            Service name
          </label>
          <input
            id="svc-name"
            name="name"
            required
            maxLength={120}
            placeholder="Haircut"
            className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </div>
        <div>
          <label htmlFor="svc-duration" className="text-sm font-medium">
            Minutes
          </label>
          <input
            id="svc-duration"
            name="durationMinutes"
            type="number"
            required
            min={1}
            max={480}
            defaultValue={30}
            className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </div>
      </div>
      <div>
        <label htmlFor="svc-desc" className="text-sm font-medium">
          Description <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <input
          id="svc-desc"
          name="description"
          maxLength={500}
          placeholder="Wash included"
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked
          className="h-4 w-4 accent-[#4263eb]"
        />
        Available for booking
      </label>
      {"error" in state && state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Adding…" : "Add service"}
      </button>
    </form>
  );
}

export function ServiceList({
  businessId,
  services,
  canManage,
}: {
  businessId: string;
  services: ServiceRow[];
  canManage: boolean;
}) {
  const [, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  async function run(fn: Promise<ActionResult>) {
    setNotice(null);
    const res = await fn;
    if (res.error) setNotice(res.error);
  }

  if (services.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">
        No services yet — add your first one above.
      </p>
    );
  }

  return (
    <>
      {notice && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {notice}
        </p>
      )}
      <ul className="mt-4 space-y-3">
      {services.map((s) => (
        <li
          key={s.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
        >
          <div>
            <p className="font-medium">
              {s.name}{" "}
              <span className="text-sm font-normal text-ink-muted">
                · {s.duration_minutes} min
              </span>
            </p>
            {s.description && (
              <p className="mt-0.5 text-sm text-ink-muted">{s.description}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!canManage && (
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  s.is_active
                    ? "bg-green-50 text-success"
                    : "bg-gray-100 text-ink-muted"
                }`}
              >
                {s.is_active ? "Active" : "Disabled"}
              </span>
            )}
            {canManage && (
              <>
                <button
                  onClick={() =>
                    start(() =>
                      run(toggleService(businessId, s.id, !s.is_active)),
                    )
                  }
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                s.is_active
                  ? "border-line text-ink-muted hover:border-warning hover:text-warning"
                  : "border-line text-ink-muted hover:border-success hover:text-success"
              }`}
            >
              {s.is_active ? "Disable" : "Enable"}
            </button>
            <button
              onClick={() => {
                if (confirm(`Delete "${s.name}"?`))
                  start(() => run(deleteService(businessId, s.id)));
              }}
              className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-danger hover:text-danger"
            >
              Delete
                </button>
              </>
            )}
          </div>
        </li>
      ))}
      </ul>
    </>
  );
}

export function QueueToggle({
  businessId,
  queueOpen,
}: {
  businessId: string;
  queueOpen: boolean;
}) {
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      {notice && (
        <p role="alert" className="text-sm text-danger">
          {notice}
        </p>
      )}
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            setNotice(null);
            const res = await toggleQueue(businessId, !queueOpen);
            if (res.error) setNotice(res.error);
          })
        }
        className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
          queueOpen ? "bg-danger hover:opacity-90" : "bg-success hover:opacity-90"
        }`}
      >
        {pending ? "…" : queueOpen ? "Pause queue" : "Open queue"}
      </button>
    </div>
  );
}
