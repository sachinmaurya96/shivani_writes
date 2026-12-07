import "server-only";
import { db, StoreError } from "./db";

/**
 * Limits kept in the database, so they hold across every server instance and
 * restart (a counter in memory would reset whenever Vercel starts a new one).
 */
export interface Limit {
  name: string;
  max: number;
  seconds: number;
}

export const LIMITS = {
  /** Sign-in attempts from one visitor */
  login: { name: "login:visitor:15m", max: 10, seconds: 900 },
  /** Sign-in attempts from everyone together, against guessing from many addresses at once */
  loginOverall: { name: "login:all:1h", max: 300, seconds: 3600 },
  /** Memories pinned by one visitor */
  memoryBurst: { name: "memory:visitor:10m", max: 5, seconds: 600 },
  memoryDaily: { name: "memory:visitor:1d", max: 20, seconds: 86400 },
  /** Memories pinned by everyone together in an hour */
  memoryOverall: { name: "memory:all:1h", max: 120, seconds: 3600 },
  /** How often the clean-up of unused uploads runs */
  tidyUp: { name: "maintenance:10m", max: 1, seconds: 600 },
} satisfies Record<string, Limit>;

/** Counts one hit and says whether it's still within the limit. `who` gives each visitor their own count. */
export async function withinLimit(limit: Limit, who?: string) {
  const { data, error } = await db().rpc("hit_rate_limit", {
    p_bucket: who ? `${limit.name}:${who}` : limit.name,
    p_limit: limit.max,
    p_window_seconds: limit.seconds,
  });
  if (error) throw new StoreError("Checking a rate limit", error);
  return data === true;
}

/**
 * Checks limits in order and stops at the first one that's used up, so a visitor
 * who is already blocked doesn't use up everyone else's shared allowance too.
 */
export async function withinLimits(...checks: [Limit, string?][]) {
  for (const [limit, who] of checks) {
    if (!(await withinLimit(limit, who))) return false;
  }
  return true;
}
