"use server";

import { revalidatePath } from "next/cache";
import { apiServer } from "@/lib/api-server";

export type ActionResult = { error?: string; ok?: boolean };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Add a teammate who already has a Qless account (matched by signup email). */
export async function inviteMember(
  businessId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const email = ((formData.get("email") as string) ?? "").trim();
  const requestedRole = formData.get("role") as string;
  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email." };
  if (!["staff", "manager"].includes(requestedRole)) {
    return { error: "Invalid role." };
  }
  try {
    await apiServer(`/api/businesses/${businessId}/team/invite`, {
      method: "POST",
      body: { email, role: requestedRole },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not invite teammate." };
  }
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}

export async function removeMember(
  businessId: string,
  userId: string,
): Promise<ActionResult> {
  try {
    await apiServer(`/api/businesses/${businessId}/team/members/${userId}`, {
      method: "DELETE",
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not remove teammate." };
  }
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
): Promise<TeamMemberRow[] | null> {
  try {
    const data = await apiServer<{ members: TeamMemberRow[] }>(
      `/api/businesses/${businessId}/team`,
    );
    return data.members;
  } catch {
    return null;
  }
}
