import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { PROJECTS_TAG } from "./content";
import { db, StoreError } from "./db";
import { MEMORIES_TAG } from "./memory-store";
import { PROMPTS_TAG } from "./prompt-store";
import { TRACKS_TAG } from "./tracks";
import { SEASON_TAG } from "./site-season";

/**
 * A fingerprint of everything the public pages show: published projects and
 * prompt posts, the relaxation tracks (and which are hidden) and the approved memories. It
 * changes whenever any of them is added, edited or removed, wherever that
 * happened (this copy of the site, another one, or the database itself).
 */
async function fingerprint() {
  const sources = [
    { table: "projects", stamp: "updated_at", filter: ["status", "published"] },
    { table: "prompt_posts", stamp: "updated_at", filter: ["status", "published"] },
    { table: "tracks", stamp: "updated_at" },
    { table: "memories", stamp: "reviewed_at", filter: ["status", "approved"] },
    { table: "site_settings", stamp: "updated_at" },
  ] as const;
  const parts = await Promise.all(
    sources.map(async (source) => {
      let query = db().from(source.table).select(source.stamp, { count: "exact" });
      if ("filter" in source) query = query.eq(source.filter[0], source.filter[1]);
      const { data, count, error } = await query.order(source.stamp, { ascending: false, nullsFirst: false }).limit(1);
      // before their migrations there are no tracks or prompt posts to show
      if (error?.code === "PGRST205" || error?.code === "42P01") return "-";
      if (error) throw new StoreError(`Reading ${source.table} for live updates`, error);
      const latest = (data?.[0] as Record<string, string | null> | undefined)?.[source.stamp] ?? "";
      return `${count ?? 0}@${latest}`;
    })
  );
  return parts.join("|");
}

const LIVE_TAGS = [PROJECTS_TAG, PROMPTS_TAG, TRACKS_TAG, MEMORIES_TAG, SEASON_TAG];
// read at most this often, however many open pages ask
const FRESH_FOR = 4000;

let latest: { version: string; at: number } | null = null;
let reading: Promise<string> | null = null;
// what this server last built its pages from
let seen: string | null = null;

/**
 * The current fingerprint, and whether this server's cached pages were built
 * before it changed. A change made here has refreshed them already; one made
 * on another copy of the site (they share the database) hasn't, so they're let
 * go now and the next visit builds them afresh.
 */
export async function checkForChanges() {
  if (!latest || Date.now() - latest.at > FRESH_FOR) {
    reading ??= fingerprint().finally(() => (reading = null));
    latest = { version: await reading, at: Date.now() };
  }
  const { version } = latest;
  const changed = seen !== null && seen !== version;
  if (seen !== version) {
    // also on the first check after the server starts: whatever it cached may be from before
    for (const tag of LIVE_TAGS) revalidateTag(tag, { expire: 0 });
    revalidatePath("/", "layout");
    seen = version;
  }
  return { version, changed };
}
