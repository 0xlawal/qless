import { Router } from "express";
import { serviceSchema } from "../validation";
import { requireAuth, sbFor, membershipRole, type AuthedRequest } from "../auth";

const router = Router({ mergeParams: true });

async function managerOr(
  req: AuthedRequest,
  businessId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return { ok: false, status: 404, error: "Not found." };
  if (role !== "owner" && role !== "manager") {
    return { ok: false, status: 403, error: "Owners and managers only." };
  }
  return { ok: true };
}

/** POST /api/businesses/:id/services — mirrors createService. */
router.post("/", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const gate = await managerOr(req, businessId);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
  const parsed = serviceSchema.safeParse({
    name: req.body?.name,
    description: req.body?.description,
    durationMinutes: Number(req.body?.durationMinutes),
    isActive: req.body?.isActive !== false,
  });
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Invalid input." });
  }
  const sb = sbFor(req);
  const { error } = await sb.from("services").insert({
    business_id: businessId,
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    duration_minutes: parsed.data.durationMinutes,
    is_active: parsed.data.isActive,
  });
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({ ok: true });
});

/** PATCH /api/businesses/:id/services/:serviceId — toggle active. */
router.patch("/:serviceId", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const gate = await managerOr(req, businessId);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
  const sb = sbFor(req);
  const { error } = await sb
    .from("services")
    .update({ is_active: req.body?.isActive !== false })
    .eq("id", req.params.serviceId)
    .eq("business_id", businessId);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

/** DELETE /api/businesses/:id/services/:serviceId — refuse when queue active. */
router.delete("/:serviceId", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const gate = await managerOr(req, businessId);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
  const sb = sbFor(req);
  const { count } = await sb
    .from("queue_entries")
    .select("id", { count: "exact", head: true })
    .eq("service_id", req.params.serviceId)
    .in("status", ["WAITING", "CALLED", "SERVING"]);
  if ((count ?? 0) > 0) {
    return res
      .status(409)
      .json({ error: "Cannot delete a service with customers in queue." });
  }
  const { error } = await sb
    .from("services")
    .delete()
    .eq("id", req.params.serviceId)
    .eq("business_id", businessId);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

export default router;
