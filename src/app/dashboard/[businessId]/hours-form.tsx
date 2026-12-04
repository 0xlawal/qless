"use client";

import { useActionState } from "react";
import { saveHours, type ActionResult } from "./hours-actions";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface HoursRow {
  day_of_week: number;
  open_time: string;
  close_time: string;
  is_closed: boolean;
}

export function HoursForm({
  businessId,
  hours,
}: {
  businessId: string;
  hours: HoursRow[];
}) {
  const [state, action, pending] = useActionState(
    saveHours.bind(null, businessId),
    {} as ActionResult,
  );
  const byDay = new Map(hours.map((h) => [h.day_of_week, h]));

  return (
    <form action={action} className="mt-4 space-y-2">
      {DAY_NAMES.map((name, d) => {
        const row = byDay.get(d);
        return (
          <div
            key={d}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 text-sm"
          >
            <span className="w-10 font-medium">{name}</span>
            <input
              type="time"
              name={`open-${d}`}
              defaultValue={(row?.open_time ?? "09:00").slice(0, 5)}
              className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm outline-none focus:border-accent"
            />
            <span className="text-ink-muted">–</span>
            <input
              type="time"
              name={`close-${d}`}
              defaultValue={(row?.close_time ?? "17:00").slice(0, 5)}
              className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm outline-none focus:border-accent"
            />
            <label className="ml-auto flex items-center gap-1.5 text-xs text-ink-muted">
              <input
                type="checkbox"
                name={`closed-${d}`}
                defaultChecked={row?.is_closed ?? false}
                className="h-4 w-4 accent-[#4263eb]"
              />
              Closed
            </label>
          </div>
        );
      })}
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-sm text-success">
          Hours saved.
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-[var(--color-base)] hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save hours"}
      </button>
    </form>
  );
}
