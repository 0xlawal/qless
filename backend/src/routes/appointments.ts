import { Router } from "express";
import { appointmentUpdateSchema } from "../validation";
import { requireAuth, sbFor, membershipRole, type AuthedRequest } from "../auth";

const router = Router({ mergeParams: true });

/** GET /api/businesses/:id/appointments — next 7 days BOOKED. */
router.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return res.status(404).json({ error: "Not found." });
  const { data, error } = await sb
    .from("appointments")
    .select("id, display_name, start_time, end_time, status, services(name, duration_minutes)")
    .eq("business_id", businessId)
    .eq("status", "BOOKED")
    .gte("start_time", new Date().toISOString())
    .order("start_time")
    .limit(200);
  if (error) return res.status(400).json({ error: error.message });
  const list = ((data ?? []) as unknown as {
    id: string; display_name: string; start_time: string; end_time: string; status: string;
    services: { name: string; duration_minutes: number } | { name: string; duration_minutes: number }[] | null;
  }[]).map((a) => {
    const svc = Array.isArray(a.services) ? a.services[0] : a.services;
    return {
      id: a.id, display_name: a.display_name, start_time: a.start_time,
      end_time: a.end_time, status: a.status,
      service_name: svc?.name ?? "Service", service_duration: svc?.duration_minutes ?? 0,
    };
  });
  res.json({ appointments: list });
});

/** PATCH /api/businesses/:id/appointments/:appointmentId — COMPLETED|CANCELLED|NOSHOW. */
router.patch("/:appointmentId", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return res.status(404).json({ error: "Not found." });
  const parsed = appointmentUpdateSchema.safeParse({ status: req.body?.status });
  if (!parsed.success) return res.status(400).json({ error: "Unknown status." });
  const { error } = await sb.rpc("staff_appointment_update", {
    p_appointment_id: req.params.appointmentId,
    p_to_status: parsed.data.status,
  });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

export default router;
