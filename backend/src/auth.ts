import type { NextFunction, Request, Response } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, userClient } from "./supabase";

export interface AuthedRequest extends Request {
  userId?: string;
  token?: string;
}

/** Verifies the Supabase JWT and attaches userId + token. */
export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  const token =
    header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!token) return res.status(401).json({ error: "Not authenticated." });
  const { data, error } = await anonClient().auth.getUser(token);
  if (error || !data.user) {
    return res.status(401).json({ error: "Not authenticated." });
  }
  req.userId = data.user.id;
  req.token = token;
  next();
}

export function sbFor(req: AuthedRequest): SupabaseClient {
  return userClient(req.token!);
}

/**
 * Returns the caller's role, or null when not a member.
 * Callers turn null into 404 so business existence never leaks.
 */
export async function membershipRole(
  sb: SupabaseClient,
  businessId: string,
  userId: string,
): Promise<string | null> {
  const { data } = await sb
    .from("business_members")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", userId)
    .single();
  return (data?.role as string) ?? null;
}
