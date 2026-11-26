"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { serviceSchema } from "@/lib/validation/queue";

export type ActionResult = { error?: string; ok?: boolean };

export async function createService(
  businessId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = serviceSchema.safeParse({
    name: formData.get("name"),
    description: (formData.get("description") as string) || undefined,
    durationMinutes: Number(formData.get("durationMinutes")),
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { supabase } = await requireManager(businessId);
  const { error } = await supabase.from("services").insert({
    business_id: businessId,
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    duration_minutes: parsed.data.durationMinutes,
    is_active: parsed.data.isActive,
  });
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function toggleService(
  businessId: string,
  serviceId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const { supabase } = await requireManager(businessId);
  const { error } = await supabase
    .from("services")
    .update({ is_active: isActive })
    .eq("id", serviceId)
    .eq("business_id", businessId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function deleteService(
  businessId: string,
  serviceId: string,
): Promise<ActionResult> {
  const { supabase } = await requireManager(businessId);
  // Refuse if any active queue entries reference this service.
  const { count } = await supabase
    .from("queue_entries")
    .select("id", { count: "exact", head: true })
    .eq("service_id", serviceId)
    .in("status", ["WAITING", "CALLED", "SERVING"]);
  if ((count ?? 0) > 0) {
    return { error: "Cannot delete a service with customers in queue." };
  }
  const { error } = await supabase
    .from("services")
    .delete()
    .eq("id", serviceId)
    .eq("business_id", businessId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function toggleQueue(
  businessId: string,
  open: boolean,
): Promise<ActionResult> {
  const { supabase } = await requireManager(businessId);
  const { error } = await supabase
    .from("businesses")
    .update({ queue_open: open })
    .eq("id", businessId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}
