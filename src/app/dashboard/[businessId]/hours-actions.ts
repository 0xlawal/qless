"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";

export type ActionResult = { error?: string; ok?: boolean };

const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** Replace the full weekly schedule (7 rows, upsert). */
export async function saveHours(
  businessId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { supabase } = await requireManager(businessId);

  const rows = DAYS.map((d) => {
    const closed = formData.get(`closed-${d}`) === "on";
    const open = (formData.get(`open-${d}`) as string) || "09:00";
    const close = (formData.get(`close-${d}`) as string) || "17:00";
    if (!closed && open >= close) {
      return { error: `Day ${d}: opening must be before closing.` };
    }
    return {
      business_id: businessId,
      day_of_week: d,
      open_time: open,
      close_time: close,
      is_closed: closed,
    };
  });

  const bad = rows.find((r) => "error" in r) as { error: string } | undefined;
  if (bad) return { error: bad.error };

  const { error } = await supabase.from("business_hours").upsert(
    rows as Record<string, unknown>[],
    { onConflict: "business_id,day_of_week" },
  );
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${businessId}`);
  return { ok: true };
}
