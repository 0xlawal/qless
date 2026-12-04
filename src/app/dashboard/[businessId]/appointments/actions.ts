"use server";

import { revalidatePath } from "next/cache";
import { apiServer } from "@/lib/api-server";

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
  try {
    const data = await apiServer<{ appointments: StaffAppointment[] }>(
      `/api/businesses/${businessId}/appointments`,
    );
    return data.appointments;
  } catch {
    return [];
  }
}

export async function updateAppointment(
  businessId: string,
  appointmentId: string,
  status: "COMPLETED" | "CANCELLED" | "NOSHOW",
): Promise<ActionResult> {
  try {
    await apiServer(
      `/api/businesses/${businessId}/appointments/${appointmentId}`,
      { method: "PATCH", body: { status } },
    );
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update booking." };
  }
  revalidatePath(`/dashboard/${businessId}/appointments`);
  return { ok: true };
}
