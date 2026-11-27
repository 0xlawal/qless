"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireMembership } from "@/lib/auth";

export type ActionResult = { error?: string; ok?: boolean };

export interface StaffAppointment {
  id: string;
  display_name: string;
  start_time: string;
  end_time: string;
  status: string;
  service_name: string;
  service_duration: number;
}

/** Upcoming BOOKED appointments for the staff board (next 7 days). */
export async function getStaffAppointments(
  businessId: string,
): Promise<StaffAppointment[]> {
  const { supabase } = await requireMembership(businessId);
  const { data } = await supabase
    .from("appointments")
    .select(
      "id, display_name, start_time, end_time, status, services(name, duration_minutes)",
    )
    .eq("business_id", businessId)
    .eq("status", "BOOKED")
    .gte("start_time", new Date().toISOString())
    .order("start_time")
    .limit(200);
  return ((data ?? []) as unknown as {
    id: string;
    display_name: string;
    start_time: string;
    end_time: string;
    status: string;
    services: { name: string; duration_minutes: number } | { name: string; duration_minutes: number }[] | null;
  }[]).map((a) => {
    const svc = Array.isArray(a.services) ? a.services[0] : a.services;
    return {
      id: a.id,
      display_name: a.display_name,
      start_time: a.start_time,
      end_time: a.end_time,
      status: a.status,
      service_name: svc?.name ?? "Service",
      service_duration: svc?.duration_minutes ?? 0,
    };
  });
}

export async function updateAppointment(
  businessId: string,
  appointmentId: string,
  status: "COMPLETED" | "CANCELLED" | "NOSHOW",
): Promise<ActionResult> {
  await requireMembership(businessId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("staff_appointment_update", {
    p_appointment_id: appointmentId,
    p_to_status: status,
  });
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}/appointments`);
  return { ok: true };
}
