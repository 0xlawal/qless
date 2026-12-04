"use client";

import { createClient } from "@/lib/supabase/client";

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

/** Browser → backend fetch with the session JWT. */
export async function apiClient<T>(
  path: string,
  init?: { method?: string; body?: unknown },
): Promise<T> {
  if (!BASE) throw new Error("NEXT_PUBLIC_API_URL is not set.");
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error("Not authenticated.");
  const res = await fetch(`${BASE}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? "Something went wrong.");
  return json as T;
}

/** Browser → backend public fetch (no login). */
export async function apiPublicClient<T>(
  path: string,
  init?: { method?: string; body?: unknown },
): Promise<T> {
  if (!BASE) throw new Error("NEXT_PUBLIC_API_URL is not set.");
  const res = await fetch(`${BASE}${path}`, {
    method: init?.method ?? "GET",
    headers: { "Content-Type": "application/json" },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? "Something went wrong.");
  return json as T;
}
