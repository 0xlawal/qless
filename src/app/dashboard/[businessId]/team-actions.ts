"use server";

import { revalidatePath } from "next/cache";
import { requireManager, requireMembership } from "@/lib/auth";

export type ActionResult = { error?: string; ok?: boolean };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Add a teammate who already has a Qless account (matched by signup email). */
export async function inviteMember(
  businessId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { supabase, role } = await requireManager(businessId);
  const email = ((formData.get("email") as string) ?? "").trim();
  const requestedRole = formData.get("role") as string;

  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email." };
  if (!["staff", "manager"].includes(requestedRole)) {
    return { error: "Invalid role." };
  }
  // Managers can only add staff; only owners can add managers.
  if (role !== "owner" && requestedRole !== "staff") {
    return { error: "Only the owner can add managers." };
  }

  // Resolve the exact email to a user id (no table enumeration).
  const { data: userId, error: lookupError } = await supabase.rpc(
    "find_profile_by_email",
    { p_email: email },
  );
  if (lookupError) return { error: lookupError.message };
  if (!userId) {
    return { error: "No Qless account uses that email yet — ask them to sign up first." };
  }

  const { data: me } = await supabase.auth.getUser();
  if (me.user?.id === userId) return { error: "That's already you." };

  const { error } = await supabase.from("business_members").insert({
    business_id: businessId,
    user_id: userId as string,
    role: requestedRole,
  });
  if (error) {
    if (error.code === "23505") return { error: "They're already on the team." };
    return { error: error.message };
  }
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function removeMember(
  businessId: string,
  userId: string,
): Promise<ActionResult> {
  const { supabase } = await requireManager(businessId);
  const { error } = await supabase
    .from("business_members")
    .delete()
    .eq("business_id", businessId)
    .eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export interface TeamMemberRow {
  userId: string;
  email: string | null;
  name: string | null;
  role: "owner" | "manager" | "staff";
  isSelf: boolean;
  isBusinessOwner: boolean;
}

/** Team list for the business page (managers see all, staff see team too). */
export async function getTeam(
  businessId: string,
  businessOwnerId: string,
): Promise<TeamMemberRow[] | null> {
  const { supabase, user } = await requireMembership(businessId);
  const { data, error } = await supabase
    .from("business_members")
    .select("user_id, role")
    .eq("business_id", businessId)
    .order("role");
  if (error || !data) return null;

  const ids = data.map((m) => m.user_id as string);
  // Profiles RLS lets each user read only their own row, so resolve
  // teammates' display info one by one via the definer lookup is not
  // possible — instead read what RLS permits and fall back gracefully.
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, email, full_name")
    .in("id", ids);
  const byId = new Map(
    (profiles ?? []).map((p) => [p.id as string, p]),
  );

  return data.map((m) => {
    const uid = m.user_id as string;
    const p = byId.get(uid) as
      | { email: string | null; full_name: string | null }
      | undefined;
    return {
      userId: uid,
      email: p?.email ?? (uid === user.id ? (user.email ?? null) : null),
      name: p?.full_name ?? null,
      role: m.role as TeamMemberRow["role"],
      isSelf: uid === user.id,
      isBusinessOwner: uid === businessOwnerId,
    };
  });
}
