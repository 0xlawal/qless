import { Router } from "express";
import { inviteSchema } from "../validation";
import { requireAuth, sbFor, membershipRole, type AuthedRequest } from "../auth";

const router = Router({ mergeParams: true });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** GET /api/businesses/:id/team — mirrors getTeam. */
router.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return res.status(404).json({ error: "Not found." });
  const { data: business } = await sb.from("businesses").select("owner_id").eq("id", businessId).single();
  const { data, error } = await sb.from("business_members").select("user_id, role").eq("business_id", businessId).order("role");
  if (error || !data) return res.status(400).json({ error: error?.message ?? "Could not load team." });
  const ids = data.map((m) => m.user_id as string);
  const { data: profiles } = await sb.from("profiles").select("id, email, full_name").in("id", ids);
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  const ownerId = business?.owner_id as string | undefined;
  res.json({
    members: data.map((m) => {
      const uid = m.user_id as string;
      const p = byId.get(uid) as { email: string | null; full_name: string | null } | undefined;
      return {
        userId: uid,
        email: p?.email ?? null,
        name: p?.full_name ?? null,
        role: m.role,
        isSelf: uid === req.userId,
        isBusinessOwner: uid === ownerId,
      };
    }),
  });
});

/** POST /api/businesses/:id/team/invite — mirrors inviteMember. */
router.post("/invite", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return res.status(404).json({ error: "Not found." });
  if (role !== "owner" && role !== "manager") {
    return res.status(403).json({ error: "Owners and managers only." });
  }
  const parsed = inviteSchema.safeParse({ email: (req.body?.email ?? "").trim(), role: req.body?.role });
  if (!parsed.success || !EMAIL_RE.test(parsed.data.email)) {
    return res.status(400).json({ error: "Enter a valid email." });
  }
  if (role !== "owner" && parsed.data.role !== "staff") {
    return res.status(403).json({ error: "Only the owner can add managers." });
  }
  const { data: userId, error: lookupError } = await sb.rpc("find_profile_by_email", { p_email: parsed.data.email });
  if (lookupError) return res.status(400).json({ error: lookupError.message });
  if (!userId) {
    return res.status(404).json({ error: "No Qless account uses that email yet — ask them to sign up first." });
  }
  if (userId === req.userId) return res.status(400).json({ error: "That's already you." });
  const { error } = await sb.from("business_members").insert({ business_id: businessId, user_id: userId as string, role: parsed.data.role });
  if (error) {
    if (error.code === "23505") return res.status(409).json({ error: "They're already on the team." });
    return res.status(400).json({ error: error.message });
  }
  res.status(201).json({ ok: true });
});

/** DELETE /api/businesses/:id/team/members/:userId — mirrors removeMember. */
router.delete("/members/:userId", requireAuth, async (req: AuthedRequest, res) => {
  const businessId = req.params.id;
  const sb = sbFor(req);
  const role = await membershipRole(sb, businessId, req.userId!);
  if (!role) return res.status(404).json({ error: "Not found." });
  if (role !== "owner" && role !== "manager") {
    return res.status(403).json({ error: "Owners and managers only." });
  }
  const { error } = await sb.from("business_members").delete().eq("business_id", businessId).eq("user_id", req.params.userId);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
});

export default router;
