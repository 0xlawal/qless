"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { businessSchema } from "@/lib/validation/queue";
import { slugify } from "@/lib/slug";

export type ActionResult = { error?: string; ok?: boolean };

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

export async function createBusiness(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = businessSchema.safeParse({
    name: formData.get("name"),
    description: (formData.get("description") as string) || undefined,
    category: (formData.get("category") as string) || undefined,
    timezone: "Africa/Lagos",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Ensure profile row exists for FK references.
  await supabase.from("profiles").upsert(
    { id: user.id, email: user.email, full_name: user.user_metadata?.full_name ?? null },
    { onConflict: "id" },
  );

  const baseSlug = slugify(parsed.data.name);
  let slug = `${baseSlug}-${randomSuffix()}`;

  // Retry on the rare slug collision.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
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
      await supabase.from("business_members").insert({
        business_id: data.id,
        user_id: user.id,
        role: "owner",
      });
      redirect(`/dashboard/${data.id}`);
    }

    if (error && error.code === "23505") {
      slug = `${baseSlug}-${randomSuffix()}`;
      continue;
    }
    return { error: error?.message ?? "Could not create business." };
  }
  return { error: "Could not create business — please try again." };
}
