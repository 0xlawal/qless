import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { user, supabase };
}

export type MembershipRole = "owner" | "manager" | "staff";

/** Returns membership or 404s (never leaks whether the business exists). */
export async function requireMembership(businessId: string) {
  const { user, supabase } = await requireUser();
  const { data: membership } = await supabase
    .from("business_members")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", user.id)
    .single();
  if (!membership) notFound();
  return { user, supabase, role: membership.role as MembershipRole };
}

/** Services/settings management: owners and managers only. */
export async function requireManager(businessId: string) {
  const ctx = await requireMembership(businessId);
  if (ctx.role !== "owner" && ctx.role !== "manager") redirect("/dashboard");
  return ctx;
}
