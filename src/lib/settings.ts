import "server-only";
import { db, StoreError } from "./db";

/** The setting, or `fallback` when it was never set (or the settings migration hasn't run yet). */
export async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const { data, error } = await db().from("site_settings").select("value").eq("key", key).maybeSingle();
  if (error?.code === "PGRST205" || error?.code === "42P01") return fallback;
  if (error) throw new StoreError(`Reading the ${key} setting`, error);
  return data ? (data.value as T) : fallback;
}

export async function writeSetting(key: string, value: unknown) {
  const { error } = await db().from("site_settings").upsert({ key, value });
  if (error) throw new StoreError(`Saving the ${key} setting`, error);
}

/** Whether settings can be saved yet (migration 20261210120000). */
export async function settingsReady() {
  const { error } = await db().from("site_settings").select("key").limit(0);
  if (error?.code === "PGRST205" || error?.code === "42P01") return false;
  if (error) throw new StoreError("Checking for settings", error);
  return true;
}
