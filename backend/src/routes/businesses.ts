import { Router } from "express";
import { businessSchema } from "../validation";
import { slugify } from "../slug";
import { requireAuth, sbFor, type AuthedRequest } from "../auth";

const router = Router();

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

/** POST /api/businesses — mirrors dashboard/actions.ts createBusiness. */
router.post("/", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = businessSchema.safeParse({
    name: req.body?.name,
    description: req.body?.description,
    category: req.body?.category,
    timezone: "Africa/Lagos",
  });
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Invalid input." });
  }
  const sb = sbFor(req);
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return res.status(401).json({ error: "Not authenticated." });

  await sb.from("profiles").upsert(
    {
      id: user.id,
      email: user.email,
      full_name: user.user_metadata?.full_name ?? null,
    },
    { onConflict: "id" },
  );

  const baseSlug = slugify(parsed.data.name);
  let slug = `${baseSlug}-${randomSuffix()}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await sb
      .from("businesses")
      .insert({
        owner_id: user.id,
        name: parsed.data.name,
        slug,
        description: parsed.data.description ?? null,
        category: parsed.data.category ?? null,
        timezone: parsed.data.timezone,
      })
      .select("id")
      .single();

    if (!error && data) {
      await sb.from("business_members").insert({
        business_id: data.id,
        user_id: user.id,
        role: "owner",
      });
      return res.status(201).json({ id: data.id });
    }
    if (error && error.code === "23505") {
      slug = `${baseSlug}-${randomSuffix()}`;
      continue;
    }
    return res
      .status(400)
      .json({ error: error?.message ?? "Could not create business." });
  }
  return res
    .status(500)
    .json({ error: "Could not create business — please try again." });
});

/** GET /api/businesses — memberships for the dashboard list. */
router.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const sb = sbFor(req);
  const { data, error } = await sb
    .from("business_members")
    .select("role, businesses(id, name, slug, category, queue_open)")
    .eq("user_id", req.userId!)
    .order("created_at", { ascending: false });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ memberships: data ?? [] });
});

export default router;
