"use server";

import { revalidatePath } from "next/cache";
import { serviceSchema } from "@/lib/validation/queue";
import { apiServer } from "@/lib/api-server";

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
  try {
    await apiServer(`/api/businesses/${businessId}/services`, {
      method: "POST",
      body: {
        name: parsed.data.name,
        description: parsed.data.description,
        durationMinutes: parsed.data.durationMinutes,
        isActive: parsed.data.isActive,
      },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not add service." };
  }
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function toggleService(
  businessId: string,
  serviceId: string,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    await apiServer(`/api/businesses/${businessId}/services/${serviceId}`, {
      method: "PATCH",
      body: { isActive },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update service." };
  }
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function deleteService(
  businessId: string,
  serviceId: string,
): Promise<ActionResult> {
  try {
    await apiServer(`/api/businesses/${businessId}/services/${serviceId}`, {
      method: "DELETE",
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not delete service." };
  }
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function toggleQueue(
  businessId: string,
  open: boolean,
): Promise<ActionResult> {
  try {
    await apiServer(`/api/businesses/${businessId}/queue-toggle`, {
      method: "POST",
      body: { open },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update queue." };
  }
  revalidatePath(`/dashboard/${businessId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}
