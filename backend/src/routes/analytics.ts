import { Router } from "express";
import { requireAuth, sbFor, membershipRole, type AuthedRequest } from "../auth";

const router = Router({ mergeParams: true });

/** GET /api/businesses/:id/analytics — mirrors getAnalytics (last 14 days). */
router.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return res.status(404).json({ error: "Not found." });

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 13);

  const [{ data: entries }, { data: services }, { data: appts }] = await Promise.all([
    sb.from("queue_entries").select("status, created_at, called_at, started_at, completed_at, service_id").eq("business_id", businessId).in("status", ["COMPLETED", "CANCELLED", "SKIPPED"]).gte("created_at", since.toISOString()).limit(2000),
    sb.from("services").select("id, name").eq("business_id", businessId),
    sb.from("appointments").select("status, start_time").eq("business_id", businessId).gte("start_time", since.toISOString()).limit(1000),
  ]);

  const serviceName = new Map((services ?? []).map((s) => [s.id as string, s.name as string]));
  const dayKeys: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    dayKeys.push(d.toISOString().slice(0, 10));
  }
  const perDay = new Map(dayKeys.map((k) => [k, { served: 0, cancelled: 0, skipped: 0, waits: [] as number[] }]));
  const perHour = new Array<number>(24).fill(0);
  const perService = new Map<string, { count: number; serviceMs: number[] }>();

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
        const ms = new Date(called).getTime() - created.getTime();
        if (ms >= 0) bucket.waits.push(ms);
      }
      const sid = e.service_id as string;
      const row = perService.get(sid) ?? { count: 0, serviceMs: [] };
      row.count += 1;
      const started = e.started_at as string | null;
      const done = e.completed_at as string | null;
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
    arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length / 60000) : null;

  const days = dayKeys.map((k) => {
    const b = perDay.get(k)!;
    const d = new Date(k + "T00:00:00Z");
    return {
      date: k,
      label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
      served: b.served, cancelled: b.cancelled, skipped: b.skipped, avgWaitMin: avg(b.waits),
    };
  });
  const peakHours = perHour.map((arrivals, h) => ({ hour: `${String(h).padStart(2, "0")}:00`, arrivals }));
  const servicesOut = [...perService.entries()]
    .map(([sid, row]) => ({ name: serviceName.get(sid) ?? "Service", count: row.count, avgServiceMin: avg(row.serviceMs) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const allWaits = [...perDay.values()].flatMap((b) => b.waits);

  res.json({
    days, peakHours, services: servicesOut,
    totals: {
      served: days.reduce((a, d) => a + d.served, 0),
      cancelled: days.reduce((a, d) => a + d.cancelled, 0),
      skipped: days.reduce((a, d) => a + d.skipped, 0),
      avgWaitMin: avg(allWaits),
      walkIns: (entries ?? []).filter((e) => e.status === "COMPLETED").length,
      appointments: (appts ?? []).filter((a) => a.status === "COMPLETED").length,
    },
  });
});

export default router;
