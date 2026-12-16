/**
 * Saves a copy of everything in the database to backups/<date>.json: projects,
 * AI prompt posts, the uploads they use, and the memory wall's records. (The photos and videos
 * themselves stay in Cloudinary; see the README for keeping a copy of those.)
 *
 *   npm run backup
 *
 * The backups folder is git-ignored. Keep the files somewhere safe: memory
 * records include the words and names visitors left.
 */
import "./load-env";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { db } from "../src/lib/db";

const TABLES = ["projects", "project_attachments", "prompt_posts", "prompt_media", "tracks", "media_assets", "memories"] as const;
// tables that only exist once their migration has run
const LATER = ["prompt_posts", "prompt_media"];
const PAGE = 1000;

async function dump(table: string) {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db().from(table).select("*").order("created_at").range(from, from + PAGE - 1);
    if (error?.code === "PGRST205" && LATER.includes(table)) return rows;
    if (error) throw new Error(`Couldn't read ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

async function main() {
  const backup: Record<string, unknown> = { version: 1, createdAt: new Date().toISOString() };
  for (const table of TABLES) backup[table] = await dump(table);
  const folder = path.join(process.cwd(), "backups");
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, `${JSON.stringify(backup, null, 2)}\n`, { mode: 0o600 });
  console.log(`Saved ${TABLES.map((t) => `${(backup[t] as unknown[]).length} ${t}`).join(", ")} to ${path.relative(process.cwd(), file)}`);
}

main().catch((problem) => {
  console.error(problem instanceof Error ? problem.message : problem);
  process.exit(1);
});
