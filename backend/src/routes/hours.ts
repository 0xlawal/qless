import { Router } from "express";
import { hoursSchema } from "../validation";
import { requireAuth, sbFor, membershipRole, type AuthedRequest } from "../auth";

const router = Router({ mergeParams: true });

/** PUT /api/businesses/:id/hours — mirrors saveHours. */
router.put("/", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return res.status(404).json({ error: "Not found." });
  if (role !== "owner" && role !== "manager") {
    return res.status(403).json({ error: "Owners and managers only." });
  }
  const parsed = hoursSchema.safeParse({ hours: req.body?.hours });
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid hours." });
  }
  for (const h of parsed.data.hours) {
    if (!h.is_closed && h.open_time >= h.close_time) {
      return res.status(400).json({ error: `Day ${h.day_of_week}: opening must be before closing.` });
    }
  }
  const rows = parsed.data.hours.map((h) => ({
    business_id: businessId,
    day_of_week: h.day_of_week,
    open_time: h.open_time,
    close_time: h.close_time,
    is_closed: h.is_closed,
  }));
  const { error } = await sb.from("business_hours").upsert(rows as never[], { onConflict: "business_id,day_of_week" });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

export default router;
