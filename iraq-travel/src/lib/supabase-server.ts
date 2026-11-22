import "server-only";
import { cookies } from "next/headers";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase clients for server code.
 * - anonClient(): public reads/submissions, protected by Row Level Security. No cookies -> safe for static pages.
 * - serviceClient(): only if SUPABASE_SERVICE_ROLE_KEY is configured (bypasses RLS; optional).
 * - staffClient(): the signed-in staff member's own Supabase session (access token in an httpOnly cookie),
 *   so every admin read/write is checked by the database's RLS policies. No service key needed.
 */
export const SB_ACCESS_COOKIE = "it_sb_at";
const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

let anon: SupabaseClient | null = null;
export function anonClient(): SupabaseClient {
  return (anon ??= createClient(url(), anonKey(), opts));
}

let service: SupabaseClient | null = null;
export function serviceClient(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return (service ??= createClient(url(), key, opts));
}

export async function staffClient(): Promise<SupabaseClient> {
  const svc = serviceClient();
  if (svc) return svc;
  let token: string | undefined;
  try {
    token = (await cookies()).get(SB_ACCESS_COOKIE)?.value;
  } catch {
    token = undefined; // outside a request (build time)
  }
  if (!token) return anonClient();
  return createClient(url(), anonKey(), { ...opts, global: { headers: { Authorization: `Bearer ${token}` } } });
}
