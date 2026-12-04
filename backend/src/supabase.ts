import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

/** No-auth client (public RPCs + auth verification). */
export function anonClient(): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Per-request client carrying the user's JWT, so Postgres RLS + RPC
 * membership checks enforce exactly as they do for the Next.js app.
 * Never use the service-role key for member data.
 */
export function userClient(token: string): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
