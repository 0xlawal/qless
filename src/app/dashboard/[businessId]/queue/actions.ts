"use server";

import { revalidatePath } from "next/cache";
import { apiServer } from "@/lib/api-server";

export type QueueActionResult = { error?: string; ok?: boolean };

export async function callNext(businessId: string) {
  try {
    await apiServer(`/api/businesses/${businessId}/call-next`, { method: "POST" });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not call next." };
  }
  revalidatePath(`/dashboard/${businessId}/queue`);
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

/** status: SERVING | COMPLETED | SKIPPED | CANCELLED | WAITING(requeue) */
export async function transitionEntry(
  businessId: string,
  entryId: string,
  status: string,
) {
  try {
    await apiServer(`/api/businesses/${businessId}/entries/${entryId}/transition`, {
      method: "POST",
      body: { status },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update entry." };
  }
  revalidatePath(`/dashboard/${businessId}/queue`);
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function addWalkIn(
  businessId: string,
  _prev: QueueActionResult,
  formData: FormData,
): Promise<QueueActionResult> {
  const name = (formData.get("displayName") as string)?.trim();
  const serviceId = formData.get("serviceId") as string;
  if (!name || name.length > 60) {
    return { error: "Enter a name (1–60 characters)." };
  }
  if (!serviceId) return { error: "Select a service." };
  try {
    await apiServer(`/api/businesses/${businessId}/walk-in`, {
      method: "POST",
      body: { displayName: name, serviceId },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not add walk-in." };
  }
  revalidatePath(`/dashboard/${businessId}/queue`);
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

/** Today's headline numbers, computed from real queue records. */
export async function getQueueSnapshot(businessId: string) {
  try {
    return await apiServer<{
      business: { id: string; name: string; slug: string; queue_open: boolean } | null;
      entries: {
        id: string; ticket_number: string; display_name: string; status: string;
        sequence_number: number; created_at: string; service_id: string;
      }[];
      services: { id: string; name: string; duration_minutes: number; is_active: boolean }[];
      stats: { servedToday: number; avgWaitMin: number | null; waiting: number };
    }>(`/api/businesses/${businessId}/snapshot`);
  } catch {
    return null;
  }
}

export type QueueSnapshot = NonNullable<
  Awaited<ReturnType<typeof getQueueSnapshot>>
>;
