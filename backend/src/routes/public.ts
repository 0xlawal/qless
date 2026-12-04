import { Router } from "express";
import { anonClient } from "../supabase";

const router = Router();
const sb = () => anonClient();

/** GET /api/public/by-slug/:slug — public queue page data. */
router.get("/by-slug/:slug", async (req, res) => {
  const c = sb();
  const { data: business } = await c
    .from("businesses")
    .select("id, name, description, category")
    .eq("slug", req.params.slug)
    .eq("is_active", true)
    .single();
  if (!business) return res.status(404).json({ error: "Not found." });
  const [{ data: status }, { data: services }, { count: waitingCount }] = await Promise.all([
    c.from("businesses").select("queue_open").eq("id", business.id).single(),
    c.from("services").select("id, name, description, duration_minutes").eq("business_id", business.id).eq("is_active", true).order("name"),
    c.from("queue_entries").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "WAITING"),
  ]);
  res.json({ business, queueOpen: status?.queue_open ?? false, services: services ?? [], waitingCount: waitingCount ?? 0 });
});

/** POST /api/public/join — anon join_queue RPC. */
router.post("/join", async (req, res) => {
  const { businessId, serviceId, displayName, idempotencyKey } = req.body ?? {};
  const name = (displayName as string)?.trim();
  if (!name || name.length > 60) {
    return res.status(400).json({ error: "Enter a display name (1–60 characters)." });
  }
  if (!serviceId) return res.status(400).json({ error: "Select a service." });
  const { data, error } = await sb().rpc("join_queue", {
    p_business_id: businessId,
    p_service_id: serviceId,
    p_display_name: name,
    p_idempotency_key: idempotencyKey ?? null,
  });
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

/** GET /api/public/availability?businessId&serviceId&day — get_availability RPC. */
router.get("/availability", async (req, res) => {
  const { businessId, serviceId, day } = req.query as Record<string, string>;
  if (!businessId || !serviceId || !day) {
    return res.status(400).json({ error: "Missing parameters." });
  }
  const { data, error } = await sb().rpc("get_availability", {
    p_business_id: businessId,
    p_service_id: serviceId,
    p_day: day,
  });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ slots: data ?? [] });
});

/** POST /api/public/book — book_appointment RPC. */
router.post("/book", async (req, res) => {
  const { businessId, serviceId, displayName, start } = req.body ?? {};
  const name = (displayName as string)?.trim();
  if (!name || name.length > 60) {
    return res.status(400).json({ error: "Enter a display name (1–60 characters)." });
  }
  const { data, error } = await sb().rpc("book_appointment", {
    p_business_id: businessId,
    p_service_id: serviceId,
    p_display_name: name,
    p_start: start,
  });
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

/** GET /api/public/ticket/:token — get_ticket RPC. */
router.get("/ticket/:token", async (req, res) => {
  const { data, error } = await sb().rpc("get_ticket", { p_token: req.params.token });
  if (error) return res.status(404).json({ error: "Ticket not found." });
  res.json(data);
});

/** POST /api/public/ticket/:token/cancel — cancel_ticket RPC. */
router.post("/ticket/:token/cancel", async (req, res) => {
  const { error } = await sb().rpc("cancel_ticket", { p_token: req.params.token });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

export default router;
