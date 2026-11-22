import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntityMap, EntityName } from "@/data/types";
import { TABLES, type Repository } from "./types";

/**
 * Supabase/PostgreSQL repository. Column names are the snake_case form of the TypeScript
 * field names (see supabase/migrations). Nested objects are stored as jsonb.
 * The client decides the privileges: the public anon client (RLS: published content only)
 * or the signed-in staff member's session (RLS: role-based staff policies).
 */
const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function toRow(rec: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (k === "passwordHash") continue; // never stored in Supabase; auth.users owns credentials
    out[toSnake(k)] = v;
  }
  return out;
}
function fromRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) && ["min", "avg", "max", "price_min_iqd", "price_max_iqd", "price_iqd", "average_cost_iqd", "room_price_min_usd", "room_price_max_usd", "recommended_visit_hours"].includes(k) ? Number(v) : v;
  return out as T;
}

export function makeSupabaseRepository(getClient: () => Promise<SupabaseClient> | SupabaseClient): Repository {
  const db = async () => getClient();
  return {
    kind: "supabase",
    async list<K extends EntityName>(entity: K) {
      const { data, error } = await (await db()).from(TABLES[entity]).select("*").limit(5000);
      if (error) throw new Error(`Supabase list ${entity}: ${error.message}`);
      return (data ?? []).map((r) => fromRow<EntityMap[K]>(r));
    },
    async get<K extends EntityName>(entity: K, id: string) {
      const { data, error } = await (await db()).from(TABLES[entity]).select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(`Supabase get ${entity}: ${error.message}`);
      return data ? fromRow<EntityMap[K]>(data) : null;
    },
    async upsert<K extends EntityName>(entity: K, record: EntityMap[K]) {
      const { data, error } = await (await db()).from(TABLES[entity]).upsert(toRow(record)).select("*").single();
      if (error) throw new Error(`Supabase upsert ${entity}: ${error.message}`);
      return fromRow<EntityMap[K]>(data);
    },
    async insertOnly<K extends EntityName>(entity: K, record: EntityMap[K]) {
      const { error } = await (await db()).from(TABLES[entity]).insert(toRow(record));
      if (error) throw new Error(`Supabase insert ${entity}: ${error.message}`);
    },
    async remove<K extends EntityName>(entity: K, id: string) {
      const { error } = await (await db()).from(TABLES[entity]).delete().eq("id", id);
      if (error) throw new Error(`Supabase delete ${entity}: ${error.message}`);
    },
  };
}
