import "server-only";
import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

let client: SupabaseClient | null = null;

/**
 * The server's connection to Supabase. It uses the secret key, which bypasses
 * row level security, so it must never reach the browser: every caller filters
 * what it reads (published projects, approved memories) itself.
 */
export function db() {
  if (!client) {
    const { url, key } = supabaseEnv();
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      // caching is decided by the callers (unstable_cache, tags), never by fetch
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
  }
  return client;
}

/** A database error with what was being done, for the server log. Never shown to visitors as it is. */
export class StoreError extends Error {
  constructor(
    doing: string,
    readonly cause: PostgrestError | Error
  ) {
    super(`${doing}: ${"code" in cause && cause.code ? `${cause.code} ` : ""}${cause.message}`);
    this.name = "StoreError";
  }

  get code() {
    return "code" in this.cause ? this.cause.code : undefined;
  }
}
