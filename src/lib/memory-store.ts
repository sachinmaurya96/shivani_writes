import "server-only";
import { unstable_cache } from "next/cache";
import { requireAdmin } from "./auth";
import { destroyAsset, FOLDERS, newPublicId, privatePhotoUrl, uploadPrivatePhoto } from "./cloudinary";
import { db, StoreError } from "./db";
import type { MemorySubmission } from "./memory-input";
import type { MemoryFrame, WallMemory, WallPage } from "./types";

/**
 * The memory wall, kept in Supabase with photos in Cloudinary. A print starts
 * as pending and only appears on the wall once it's approved in the dashboard.
 * Photos are private Cloudinary assets: the wall shows approved ones through
 * signed addresses, and the dashboard previews pending ones through its own
 * signed-in route, so a pending photo has no address anyone else could use.
 */
export const MEMORIES_TAG = "memories";
export const WALL_PAGE = 12;
export const MAX_WALL_PAGE = 24;
/** Prints waiting for a look; past this, new ones wait until some are approved or rejected */
const MAX_QUEUE = 300;

export type ReviewStatus = "pending" | "approved" | "rejected";

interface MemoryRow {
  id: string;
  created_at: string;
  status: ReviewStatus | "uploading";
  public_id: string;
  version: number;
  format: string;
  frame: MemoryFrame;
  seed: number;
  words: string;
  name: string | null;
  taken_at: string;
}

/** A memory as the dashboard shows it for review. */
export interface ReviewMemory extends Omit<WallMemory, "photo"> {
  status: ReviewStatus;
  submittedAt: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export const isMemoryId = (id: unknown): id is string => typeof id === "string" && UUID.test(id);

/* Paging through the wall: the cursor is where the last page ended. */

export function encodeCursor(row: { created_at: string; id: string }) {
  return Buffer.from(`${row.created_at}|${row.id}`).toString("base64url");
}

/** The cursor's position, or null if it isn't one this site made. */
export function decodeCursor(cursor: string): { createdAt: string; id: string } | null {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(cursor)) return null;
  const [createdAt, id, extra] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  return extra === undefined && TIMESTAMP.test(createdAt ?? "") && isMemoryId(id) ? { createdAt, id } : null;
}

const toWallMemory = (row: MemoryRow): WallMemory => ({
  id: row.id,
  photo: privatePhotoUrl({ publicId: row.public_id, version: row.version, format: row.format }),
  frame: row.frame,
  seed: row.seed,
  words: row.words,
  ...(row.name && { name: row.name }),
  takenAt: row.taken_at,
});

async function selectWall(cursor: string | null, limit: number): Promise<WallPage> {
  let query = db()
    .from("memories")
    .select("id,created_at,public_id,version,format,frame,seed,words,name,taken_at")
    // only approved prints, so nothing in this cache can expose a pending one
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  const after = cursor ? decodeCursor(cursor) : null;
  if (after) query = query.or(`created_at.lt."${after.createdAt}",and(created_at.eq."${after.createdAt}",id.lt.${after.id})`);
  const { data, error } = await query;
  if (error) throw new StoreError("Loading the memory wall", error);
  const rows = data as MemoryRow[];
  const page = rows.slice(0, limit);
  return { memories: page.map(toWallMemory), nextCursor: rows.length > limit ? encodeCursor(page[page.length - 1]) : null };
}

const cachedWall = unstable_cache(selectWall, ["memory-wall", "v1"], { tags: [MEMORIES_TAG], revalidate: 60 });

/** One page of approved memories, newest first. Check the cursor with decodeCursor first. */
export function getWall(cursor: string | null = null, limit = WALL_PAGE) {
  return cachedWall(cursor, Math.min(Math.max(1, Math.floor(limit)), MAX_WALL_PAGE));
}

/* Pinning a new print. */

async function forget(id: string, publicId: string) {
  await destroyAsset("image", "authenticated", publicId).catch(() => {});
  await db().from("memories").delete().eq("id", id).eq("status", "uploading");
}

/**
 * Saves a print as pending. The row is reserved before the photo is uploaded,
 * so if anything fails halfway the clean-up can always find and remove the
 * photo; when it can, it removes both straight away.
 */
export async function submitMemory(memory: MemorySubmission): Promise<"pending" | "queue-full"> {
  const { count, error: countError } = await db().from("memories").select("id", { count: "exact", head: true }).in("status", ["uploading", "pending"]);
  if (countError) throw new StoreError("Counting waiting memories", countError);
  if ((count ?? 0) >= MAX_QUEUE) return "queue-full";

  const publicId = newPublicId(FOLDERS.memories);
  const reserve = (frame: MemoryFrame) =>
    db()
      .from("memories")
      .insert({ public_id: publicId, frame, seed: memory.seed, words: memory.words, name: memory.name, taken_at: memory.takenAt })
      .select("id")
      .single();
  let { data, error } = await reserve(memory.frame);
  // until the snow frame's migration has run, the database only knows the first three garlands:
  // keep the visitor's print rather than lose it, in the garland it has always known
  if (error?.code === "23514" && memory.frame === "snow" && error.message.includes("memories_frame_check")) {
    console.warn("The snow frame needs supabase/migrations/20261210130000_snow_frame.sql; this print was saved with the sakura garland.");
    ({ data, error } = await reserve("sakura"));
  }
  if (error) throw new StoreError("Reserving a memory", error);
  const { id } = data as { id: string };

  try {
    const photo = await uploadPrivatePhoto(memory.photo, publicId);
    if (photo.type !== "authenticated" || photo.format !== "jpg" || photo.width !== memory.width || photo.height !== memory.height) {
      throw new Error("Cloudinary stored the photo differently than expected");
    }
    const { error: doneError } = await db()
      .from("memories")
      .update({ status: "pending", version: photo.version, format: photo.format, width: photo.width, height: photo.height, bytes: photo.bytes })
      .eq("id", id)
      .eq("status", "uploading");
    if (doneError) throw new StoreError("Finishing a memory", doneError);
  } catch (problem) {
    await forget(id, publicId);
    throw problem;
  }
  return "pending";
}

/* The dashboard's own. */

export async function memoryCounts(): Promise<Record<ReviewStatus, number>> {
  await requireAdmin();
  const { data, error } = await db().rpc("memory_counts");
  if (error) throw new StoreError("Counting memories", error);
  const counts = data as Record<string, number>;
  return { pending: counts.pending ?? 0, approved: counts.approved ?? 0, rejected: counts.rejected ?? 0 };
}

export async function listForReview(status: ReviewStatus, limit = 60): Promise<ReviewMemory[]> {
  await requireAdmin();
  const { data, error } = await db()
    .from("memories")
    .select("id,created_at,status,frame,seed,words,name,taken_at")
    .eq("status", status)
    .order("created_at", { ascending: status === "pending" })
    .limit(limit);
  if (error) throw new StoreError("Loading memories to review", error);
  return (data as MemoryRow[]).map((row) => ({
    id: row.id,
    status: row.status as ReviewStatus,
    submittedAt: row.created_at,
    frame: row.frame,
    seed: row.seed,
    words: row.words,
    ...(row.name && { name: row.name }),
    takenAt: row.taken_at,
  }));
}

/** Where a memory's photo is, for the dashboard's preview route. */
export async function photoForReview(id: string) {
  await requireAdmin();
  const { data, error } = await db().from("memories").select("public_id,version,format,status").eq("id", id).neq("status", "uploading").maybeSingle();
  if (error) throw new StoreError("Finding a memory's photo", error);
  const row = data as Pick<MemoryRow, "public_id" | "version" | "format"> | null;
  return row ? { publicId: row.public_id, version: row.version, format: row.format } : null;
}

const MOVES: Record<"approved" | "rejected", ReviewStatus[]> = { approved: ["pending", "rejected"], rejected: ["pending"] };

/** Approves or rejects a memory. False if it wasn't in a state that allows it. */
export async function reviewMemory(id: string, to: "approved" | "rejected") {
  await requireAdmin();
  const { data, error } = await db()
    .from("memories")
    .update({ status: to, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .in("status", MOVES[to])
    .select("id");
  if (error) throw new StoreError("Reviewing a memory", error);
  return (data as unknown[]).length > 0;
}

/** Deletes a memory and its photo (cleared from the CDN too). The record goes only once the photo is gone. */
export async function deleteMemory(id: string) {
  await requireAdmin();
  const { data, error } = await db().from("memories").select("public_id").eq("id", id).maybeSingle();
  if (error) throw new StoreError("Finding a memory", error);
  if (!data) return false;
  await destroyAsset("image", "authenticated", (data as { public_id: string }).public_id);
  const { error: deleteError } = await db().from("memories").delete().eq("id", id);
  if (deleteError) throw new StoreError("Deleting a memory", deleteError);
  return true;
}

/**
 * Part of the clean-up: prints whose upload never finished (an hour on), and
 * rejected prints after 30 days, are deleted with their photos.
 */
export async function removeStaleMemories() {
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const monthAgo = new Date(Date.now() - 30 * 86400_000).toISOString();
  const { data, error } = await db()
    .from("memories")
    .select("id,public_id")
    .or(`and(status.eq.uploading,created_at.lt."${hourAgo}"),and(status.eq.rejected,reviewed_at.lt."${monthAgo}")`)
    .limit(20);
  if (error) throw new StoreError("Finding stale memories", error);
  let removed = 0;
  for (const row of data as Pick<MemoryRow, "id" | "public_id">[]) {
    try {
      await destroyAsset("image", "authenticated", row.public_id);
      await db().from("memories").delete().eq("id", row.id);
      removed++;
    } catch (problem) {
      console.error("A stale memory couldn't be removed yet.", problem instanceof Error ? problem.message : problem);
    }
  }
  return removed;
}
