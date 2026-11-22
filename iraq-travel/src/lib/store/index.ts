import "server-only";
import { supabaseConfigured } from "@/lib/env";
import { anonClient, staffClient } from "@/lib/supabase-server";
import { fileRepository } from "./file-store";
import { makeSupabaseRepository } from "./supabase-store";
import type { Repository } from "./types";

const publicSupabase = makeSupabaseRepository(() => anonClient());
const staffSupabase = makeSupabaseRepository(() => staffClient());

/** Public pages & visitor submissions: anonymous access (RLS), never reads cookies. */
export function publicRepo(): Repository {
  return supabaseConfigured() ? publicSupabase : fileRepository;
}

/** Admin/staff code: the signed-in staff member's Supabase session (RLS staff policies). */
export function repo(): Repository {
  return supabaseConfigured() ? staffSupabase : fileRepository;
}

export function newId(prefix = ""): string {
  return `${prefix}${crypto.randomUUID()}`;
}
