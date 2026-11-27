"use server";

import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/auth";

export interface AnalyticsData {
  days: {
    date: string;
    label: string;
    served: number;
    cancelled: number;
    skipped: number;
    avgWaitMin: number | null;
  }[];
  peakHours: { hour: string; arrivals: number }[];
  services: { name: string; count: number; avgServiceMin: number | null }[];
  totals: {
    served: number;
    cancelled: number;
    skipped: number;
    avgWaitMin: number | null;
    walkIns: number;
    appointments: number;
  };
}

/** Last 14 days of real operational data. Empty days included (zeros). */
export async function getAnalytics(
  businessId: string,
): Promise<AnalyticsData | null> {
  const { supabase } = await requireMembership(businessId);
  const authed = await createClient();
  const {
    data: { user },
  } = await authed.auth.getUser();
  void user;

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 13);

  const [{ data: entries }, { data: services }, { data: appts }] =
    await Promise.all([
      supabase
        .from("queue_entries")
        .select("status, created_at, called_at, started_at, completed_at, service_id")
        .eq("business_id", businessId)
        .in("status", ["COMPLETED", "CANCELLED", "SKIPPED"])
        .gte("created_at", since.toISOString())
        .limit(2000),
      supabase
        .from("services")
        .select("id, name")
        .eq("business_id", businessId),
      supabase
        .from("appointments")
        .select("status, start_time")
        .eq("business_id", businessId)
        .gte("start_time", since.toISOString())
        .limit(1000),
    ]);

  const serviceName = new Map(
    (services ?? []).map((s) => [s.id as string, s.name as string]),
  );

  // Bucket per day (UTC day key is fine for MVP reporting).
  const dayKeys: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    dayKeys.push(d.toISOString().slice(0, 10));
  }
  const perDay = new Map(
    dayKeys.map((k) => [
      k,
      { served: 0, cancelled: 0, skipped: 0, waits: [] as number[] },
    ]),
  );
  const perHour = new Array<number>(24).fill(0);
  const perService = new Map<
    string,
    { count: number; serviceMs: number[] }
  >();

  for (const e of entries ?? []) {
    const status = e.status as string;
    const created = new Date(e.created_at as string);
    const key = (e.created_at as string).slice(0, 10);
    const bucket = perDay.get(key);
    perHour[created.getUTCHours()] += 1;
    if (!bucket) continue;

    if (status === "COMPLETED") {
      bucket.served += 1;
      const called = e.called_at as string | null;
      if (called) {
        const ms =
          new Date(called).getTime() - created.getTime();
        if (ms >= 0) bucket.waits.push(ms);
      }
      const sid = e.service_id as string;
      const started = e.started_at as string | null;
      const done = e.completed_at as string | null;
      const row = perService.get(sid) ?? { count: 0, serviceMs: [] };
      row.count += 1;
      if (started && done) {
        const ms = new Date(done).getTime() - new Date(started).getTime();
        if (ms >= 0) row.serviceMs.push(ms);
      }
      perService.set(sid, row);
    } else if (status === "CANCELLED") {
      bucket.cancelled += 1;
    } else if (status === "SKIPPED") {
      bucket.skipped += 1;
    }
  }

  const avg = (arr: number[]) =>
    arr.length > 0
      ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length / 60000)
      : null;

  const days = dayKeys.map((k) => {
    const b = perDay.get(k)!;
    const d = new Date(k + "T00:00:00Z");
    return {
      date: k,
      label: d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
      served: b.served,
      cancelled: b.cancelled,
      skipped: b.skipped,
      avgWaitMin: avg(b.waits),
    };
  });

  const peakHours = perHour
    .map((arrivals, h) => ({
      hour: `${String(h).padStart(2, "0")}:00`,
      arrivals,
    }))
    .filter((_, h) => {
      // Keep a useful window: show hours that ever had arrivals, ±context.
      void h;
      return true;
    });

  const servicesOut = [...perService.entries()]
    .map(([sid, row]) => ({
      name: serviceName.get(sid) ?? "Service",
      count: row.count,
      avgServiceMin: avg(row.serviceMs),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const allWaits = [...perDay.values()].flatMap((b) => b.waits);
  const totals = {
    served: days.reduce((a, d) => a + d.served, 0),
    cancelled: days.reduce((a, d) => a + d.cancelled, 0),
    skipped: days.reduce((a, d) => a + d.skipped, 0),
    avgWaitMin: avg(allWaits),
    walkIns:
      (entries ?? []).filter((e) => e.status === "COMPLETED").length,
    appointments:
      (appts ?? []).filter((a) => a.status === "COMPLETED").length,
  };

  return { days, peakHours, services: servicesOut, totals };
}
