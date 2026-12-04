"use server";

import { redirect } from "next/navigation";
import { businessSchema } from "@/lib/validation/queue";
import { apiServer } from "@/lib/api-server";

export type ActionResult = { error?: string; ok?: boolean };

export async function createBusiness(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = businessSchema.safeParse({
    name: formData.get("name"),
    description: (formData.get("description") as string) || undefined,
    category: (formData.get("category") as string) || undefined,
    timezone: "Africa/Lagos",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  // NB: redirect() throws — it must sit outside try/catch or the catch
  // swallows the redirect and returns a bogus error.
  let id: string;
  try {
    const data = await apiServer<{ id: string }>("/api/businesses", {
      method: "POST",
      body: {
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
      },
    });
    id = data.id;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create business." };
  }
  redirect(`/dashboard/${id}`);
}
