"use client";

import { useEffect, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  getStaffAppointments,
  updateAppointment,
  type ActionResult,
  type StaffAppointment,
} from "./actions";

function Row({
  businessId,
  appt,
}: {
  businessId: string;
  appt: StaffAppointment;
}) {
  const [, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  async function run(p: Promise<ActionResult>) {
    setNotice(null);
    const res = await p;
    if (res.error) setNotice(res.error);
  }

  const when = new Date(appt.start_time);
  const today = new Date().toDateString() === when.toDateString();

  return (
    <li className="rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">{appt.display_name}</p>
        <span className="text-xs text-ink-muted">
          {today ? "Today" : when.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{" "}
          {when.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
      <p className="mt-0.5 text-sm text-ink-muted">
        {appt.service_name} · {appt.service_duration} min
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          onClick={() => start(() => run(updateAppointment(businessId, appt.id, "COMPLETED")))}
          className="rounded-lg bg-success px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          Complete
        </button>
        <button
          onClick={() => start(() => run(updateAppointment(businessId, appt.id, "NOSHOW")))}
          className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-warning hover:text-warning"
        >
          No-show
        </button>
        <button
          onClick={() => start(() => run(updateAppointment(businessId, appt.id, "CANCELLED")))}
          className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-danger hover:text-danger"
        >
          Cancel
        </button>
      </div>
      {notice && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {notice}
        </p>
      )}
    </li>
  );
}

export function AppointmentsBoard({
  businessId,
  initial,
}: {
  businessId: string;
  initial: StaffAppointment[];
}) {
  const [list, setList] = useState(initial);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      const next = await getStaffAppointments(businessId);
      if (!cancelled) setList(next);
    }
    const supabase = createClient();
    const channel = supabase
      .channel(`appts-${businessId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "appointments",
          filter: `business_id=eq.${businessId}`,
        },
        () => refresh(),
      )
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [businessId]);

  if (list.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">
        No upcoming bookings. Share your queue link so customers can book.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {list.map((a) => (
        <Row key={a.id} businessId={businessId} appt={a} />
      ))}
    </ul>
  );
}
