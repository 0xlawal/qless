import { Router } from "express";
import { randomUUID } from "crypto";
import { transitionSchema } from "../validation";
import { requireAuth, sbFor, membershipRole, type AuthedRequest } from "../auth";

const router = Router({ mergeParams: true });

async function memberOr404(req: AuthedRequest, businessId: string) {
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  return role ? { sb } : null;
}

/** GET /api/businesses/:id — business + services + waiting count. */
router.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const m = await memberOr404(req, businessId);
  if (!m) return res.status(404).json({ error: "Not found." });
  const { sb } = m;
  const [{ data: business }, { data: services }, { count: waitingCount }, { data: hours }] =
    await Promise.all([
      sb.from("businesses").select("id, name, slug, description, category, queue_open, owner_id").eq("id", businessId).single(),
      sb.from("services").select("id, name, description, duration_minutes, is_active").eq("business_id", businessId).order("name"),
      sb.from("queue_entries").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("status", "WAITING"),
      sb.from("business_hours").select("day_of_week, open_time, close_time, is_closed").eq("business_id", businessId),
    ]);
  if (!business) return res.status(404).json({ error: "Not found." });
  res.json({ business, services: services ?? [], waitingCount: waitingCount ?? 0, hours: hours ?? [] });
});

/** POST /api/businesses/:id/queue-toggle — mirrors toggleQueue. */
router.post("/queue-toggle", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const m = await memberOr404(req, businessId);
  if (!m) return res.status(404).json({ error: "Not found." });
  const role = await membershipRole(m.sb, businessId, req.userId!);
  if (role !== "owner" && role !== "manager") {
    return res.status(403).json({ error: "Owners and managers only." });
  }
  const { error } = await m.sb
    .from("businesses")
    .update({ queue_open: req.body?.open === true })
    .eq("id", businessId);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

/** GET /api/businesses/:id/snapshot — mirrors getQueueSnapshot. */
router.get("/snapshot", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const m = await memberOr404(req, businessId);
  if (!m) return res.status(404).json({ error: "Not found." });
  const { sb } = m;
  const [business, entries, services] = await Promise.all([
    sb.from("businesses").select("id, name, slug, queue_open").eq("id", businessId).single(),
    sb.from("queue_entries").select("id, ticket_number, display_name, status, sequence_number, created_at, service_id").eq("business_id", businessId).in("status", ["WAITING", "CALLED", "SERVING"]).order("sequence_number"),
    sb.from("services").select("id, name, duration_minutes, is_active").eq("business_id", businessId).eq("is_active", true).order("name"),
  ]);
  if (!business.data) return res.status(404).json({ error: "Not found." });

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [{ count: servedToday }, { data: todaysDone }] = await Promise.all([
    sb.from("queue_entries").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("status", "COMPLETED").gte("completed_at", startOfDay.toISOString()),
    sb.from("queue_entries").select("created_at, called_at").eq("business_id", businessId).eq("status", "COMPLETED").gte("completed_at", startOfDay.toISOString()).not("called_at", "is", null).limit(200),
  ]);
  const waits = (todaysDone ?? []).map((e) => new Date(e.called_at as string).getTime() - new Date(e.created_at as string).getTime()).filter((ms) => ms >= 0);
  const avgWaitMin = waits.length > 0 ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length / 60000) : null;

  res.json({
    business: business.data,
    entries: entries.data ?? [],
    services: services.data ?? [],
    stats: {
      servedToday: servedToday ?? 0,
      avgWaitMin,
      waiting: (entries.data ?? []).filter((e) => e.status === "WAITING").length,
    },
  });
});

/** POST /api/businesses/:id/call-next — mirrors callNext. */
router.post("/call-next", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const m = await memberOr404(req, businessId);
  if (!m) return res.status(404).json({ error: "Not found." });
  const { error } = await m.sb.rpc("call_next", { p_business_id: businessId });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

/** POST /api/businesses/:id/entries/:entryId/transition — mirrors transitionEntry. */
router.post("/entries/:entryId/transition", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const m = await memberOr404(req, businessId);
  if (!m) return res.status(404).json({ error: "Not found." });
  const parsed = transitionSchema.safeParse({ status: req.body?.status });
  if (!parsed.success) return res.status(400).json({ error: "Unknown status." });
  const { error } = await m.sb.rpc("transition_entry", {
    p_entry_id: req.params.entryId,
    p_to_status: parsed.data.status,
  });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

/** POST /api/businesses/:id/walk-in — mirrors addWalkIn. */
router.post("/walk-in", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const m = await memberOr404(req, businessId);
  if (!m) return res.status(404).json({ error: "Not found." });
  const name = (req.body?.displayName as string)?.trim();
  const serviceId = req.body?.serviceId as string;
  if (!name || name.length > 60) {
    return res.status(400).json({ error: "Enter a name (1–60 characters)." });
  }
  if (!serviceId) return res.status(400).json({ error: "Select a service." });
  const { error } = await m.sb.rpc("join_queue", {
    p_business_id: businessId,
    p_service_id: serviceId,
    p_display_name: name,
    p_idempotency_key: randomUUID(),
  });
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({ ok: true });
});

export default router;
