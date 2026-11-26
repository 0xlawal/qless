"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/auth";

export type QueueActionResult = { error?: string; ok?: boolean };

async function staffRpc(
  businessId: string,
  fn: "call_next" | "transition_entry",
  args: Record<string, unknown>,
): Promise<QueueActionResult> {
  const { supabase } = await requireMembership(businessId);
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}/queue`);
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function callNext(businessId: string) {
  return staffRpc(businessId, "call_next", { p_business_id: businessId });
}

/** status: SERVING | COMPLETED | SKIPPED | CANCELLED | WAITING(requeue) */
export async function transitionEntry(
  businessId: string,
  entryId: string,
  status: string,
) {
  return staffRpc(businessId, "transition_entry", {
    p_entry_id: entryId,
    p_to_status: status,
  });
}

export async function addWalkIn(
  businessId: string,
  _prev: QueueActionResult,
  formData: FormData,
): Promise<QueueActionResult> {
  const { supabase } = await requireMembership(businessId);
  const name = (formData.get("displayName") as string)?.trim();
  const serviceId = formData.get("serviceId") as string;
  if (!name || name.length > 60) {
    return { error: "Enter a name (1–60 characters)." };
  }
  if (!serviceId) return { error: "Select a service." };
  const { error } = await supabase.rpc("join_queue", {
    p_business_id: businessId,
    p_service_id: serviceId,
    p_display_name: name,
    p_idempotency_key: crypto.randomUUID(),
  });
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}/queue`);
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

/** Today's headline numbers, computed from real queue records. */
export async function getQueueSnapshot(businessId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: membership } = await supabase
    .from("business_members")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", user.id)
    .single();
  if (!membership) return null;

  const [business, entries, services] = await Promise.all([
    supabase
      .from("businesses")
      .select("id, name, slug, queue_open")
      .eq("id", businessId)
      .single(),
    supabase
      .from("queue_entries")
      .select("id, ticket_number, display_name, status, sequence_number, created_at, service_id")
      .eq("business_id", businessId)
      .in("status", ["WAITING", "CALLED", "SERVING"])
      .order("sequence_number"),
    supabase
      .from("services")
      .select("id, name, duration_minutes, is_active")
      .eq("business_id", businessId)
      .eq("is_active", true)
      .order("name"),
  ]);

  // Today's completed stats (server clock, UTC day boundary is fine for MVP).
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [{ count: servedToday }, { data: todaysDone }] = await Promise.all([
    supabase
      .from("queue_entries")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)
      .eq("status", "COMPLETED")
      .gte("completed_at", startOfDay.toISOString()),
    supabase
      .from("queue_entries")
      .select("created_at, called_at")
      .eq("business_id", businessId)
      .eq("status", "COMPLETED")
      .gte("completed_at", startOfDay.toISOString())
      .not("called_at", "is", null)
      .limit(200),
  ]);

  const waits =
    todaysDone
      ?.map((e) => {
        if (!e.called_at) return null;
        return (
          new Date(e.called_at).getTime() - new Date(e.created_at).getTime()
        );
      })
      .filter((ms): ms is number => ms != null && ms >= 0) ?? [];
  const avgWaitMin =
    waits.length > 0
      ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length / 60000)
      : null;

  return {
    business: business.data,
    entries: entries.data ?? [],
    services: services.data ?? [],
    stats: {
      servedToday: servedToday ?? 0,
      avgWaitMin,
      waiting: (entries.data ?? []).filter((e) => e.status === "WAITING").length,
    },
  };
}

export type QueueSnapshot = NonNullable<
  Awaited<ReturnType<typeof getQueueSnapshot>>
>;
