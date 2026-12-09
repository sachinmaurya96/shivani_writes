import "server-only";
import { unstable_cache } from "next/cache";
import { requireAdmin } from "./auth";
import { db, StoreError } from "./db";
import { checkedAudio } from "./media-store";
import { relaxTracks, type Track } from "./relax";
import { readSetting, writeSetting } from "./settings";
import type { TrackDetails } from "./track-draft";
import type { UploadLimits } from "./types";

/**
 * The relaxation music uploaded from the dashboard, kept in Supabase with the
 * audio in Cloudinary. The relaxation room plays them before its night sounds.
 */
export const TRACKS_TAG = "tracks";

export interface StoredTrack {
  id: string;
  title: string;
  description: string | null;
  src: string;
  publicId: string;
  format: string;
  bytes: number;
  duration: number | null;
}

interface TrackRow {
  id: string;
  title: string;
  description: string | null;
  audio_src: string;
  audio_public_id: string;
  format: string;
  bytes: number;
  duration: number | null;
}

const COLUMNS = "id,title,description,audio_src,audio_public_id,format,bytes,duration";

const toTrack = (row: TrackRow): StoredTrack => ({
  id: row.id,
  title: row.title,
  description: row.description,
  src: row.audio_src,
  publicId: row.audio_public_id,
  format: row.format,
  bytes: Number(row.bytes),
  duration: row.duration === null ? null : Number(row.duration),
});

async function selectTracks() {
  const { data, error } = await db().from("tracks").select(COLUMNS).order("position").order("created_at");
  if (error) throw new StoreError("Loading tracks", error);
  return (data as TrackRow[]).map(toTrack);
}

const cachedTracks = unstable_cache(selectTracks, ["relax-tracks", "v1"], { tags: [TRACKS_TAG], revalidate: 60 });

/** The uploaded music, ready for the relaxation room's player. */
export async function getRelaxTracks(): Promise<Track[]> {
  return (await cachedTracks()).map((t) => ({
    id: uploadedTrackId(t.id),
    kind: "file",
    src: t.src,
    title: t.title,
    subtitle: t.description ?? "From the collection",
    duration: Math.round(t.duration ?? 0),
  }));
}

/* The dashboard's own. */

export const isTrackId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export async function listTracks() {
  await requireAdmin();
  return selectTracks();
}

/** Adds a track for an upload, after checking with Cloudinary that it really is audio. */
export async function createTrack(publicId: string, details: TrackDetails, limits: UploadLimits) {
  await requireAdmin();
  const audio = await checkedAudio(publicId, limits);
  const { data, error } = await db().rpc("add_track", {
    p_track: {
      title: details.title,
      description: details.description || null,
      audio_src: audio.src,
      audio_public_id: audio.publicId,
      format: audio.format,
      bytes: audio.bytes,
      duration: audio.duration,
    },
  });
  if (error?.message === "media_unavailable") return null;
  if (error) throw new StoreError("Adding a track", error);
  return data as string;
}

export async function updateTrackDetails(id: string, details: TrackDetails) {
  await requireAdmin();
  const { data, error } = await db()
    .from("tracks")
    .update({ title: details.title, description: details.description || null })
    .eq("id", id)
    .select("id");
  if (error) throw new StoreError("Updating a track", error);
  return (data as unknown[]).length > 0;
}

/** Deletes a track and returns its upload's id, so the file can be tidied away. */
export async function deleteTrackRecord(id: string) {
  await requireAdmin();
  const { data, error } = await db().from("tracks").delete().eq("id", id).select("audio_public_id");
  if (error) throw new StoreError("Deleting a track", error);
  return (data as { audio_public_id: string }[])[0]?.audio_public_id ?? null;
}

/* Showing and hiding tracks */

const HIDDEN = "hidden_tracks";
/** The relaxation room's id for an uploaded track (built-in tracks use their own, e.g. "suzume") */
export const uploadedTrackId = (id: string) => `upload-${id}`;

const cachedHidden = unstable_cache(async () => {
  const ids = await readSetting<unknown>(HIDDEN, []);
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
}, ["hidden-tracks", "v1"], { tags: [TRACKS_TAG], revalidate: 60 });

/** Ids of the tracks kept out of the relaxation room. */
export const hiddenTracks = () => cachedHidden();

/** Everything the relaxation room plays, in order: uploads first, then the built-in music and night sounds. */
export async function relaxPlaylist(): Promise<Track[]> {
  const hidden = new Set(await hiddenTracks());
  const all = [...(await getRelaxTracks()), ...relaxTracks];
  const shown = all.filter((t) => !hidden.has(t.id));
  // a room with nothing to play would be broken, so it keeps the built-ins then
  return shown.length ? shown : relaxTracks;
}

/** Shows or hides one track (uploaded or built-in) in the relaxation room. */
export async function setTrackHidden(id: string, hidden: boolean) {
  await requireAdmin();
  const now = new Set(await readSetting<string[]>(HIDDEN, []));
  if (hidden) now.add(id);
  else now.delete(id);
  // forget tracks that no longer exist, so the list doesn't grow forever
  const uploads = new Set((await selectTracks()).map((t) => uploadedTrackId(t.id)));
  const known = (x: string) => uploads.has(x) || relaxTracks.some((t) => t.id === x);
  await writeSetting(HIDDEN, [...now].filter(known));
}
