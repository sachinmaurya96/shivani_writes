import "server-only";
import { destroyAsset, findAsset, firstBytes, FOLDERS, newPublicId, type ResourceType } from "./cloudinary";
import { db, StoreError } from "./db";
import { cloudinaryEnv } from "./env";
import type { GalleryItem, ProjectAttachment, ProjectMedia, UploadLimits } from "./types";

/**
 * The project uploads the dashboard sent to Cloudinary, tracked in the
 * media_assets table from the moment an upload is allowed. Only files recorded
 * there, inside the site's own Cloudinary folder, are ever deleted.
 */
/** media: a project's picture or video; poster: a video's cover; audio: a relaxation track; attachment: a ZIP download */
export type Purpose = "media" | "poster" | "audio" | "attachment";

interface AssetRow {
  public_id: string;
  resource_type: ResourceType;
  purpose: Purpose;
  status: "pending" | "ready" | "deleting";
  format: string | null;
  bytes: number | null;
  width: number | null;
  height: number | null;
  version: number | null;
  secure_url: string | null;
  duration: number | null;
}

const FORMATS: Record<Purpose, string[]> = {
  media: ["jpg", "png", "webp", "avif", "gif", "mp4", "webm"],
  poster: ["jpg", "png", "webp", "avif"],
  audio: ["mp3", "m4a", "wav", "ogg", "aac", "flac"],
  attachment: ["zip"],
};
const FOLDER: Record<Purpose, string> = { media: FOLDERS.projects, poster: FOLDERS.projects, audio: FOLDERS.music, attachment: FOLDERS.attachments };
/** Every ZIP starts with "PK" and then 03 04 (or 05 06 when it's empty) */
const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b && ((b[2] === 3 && b[3] === 4) || (b[2] === 5 && b[3] === 6));
/** Uploads allowed but not used yet; past this, finish or remove some first */
const MAX_PENDING = 100;

/** Only uploads in the dashboard's own folders (never the memory wall's, or anything else in the account) */
export const isOurUpload = (publicId: string) => [FOLDERS.projects, FOLDERS.music, FOLDERS.attachments].some((folder) => publicId.startsWith(`${folder}/`));
const ours = isOurUpload;

/** The upload didn't arrive, isn't the kind expected, or isn't one of ours. */
export class MediaProblem extends Error {
  constructor(readonly field: "media" | "poster" | "audio" | "attachments") {
    super(`The ${field} upload couldn't be used`);
    this.name = "MediaProblem";
  }
}

/** Records a new upload and returns the public id it must use, or null when too many are unfinished. */
export async function reserveUpload(resourceType: ResourceType, purpose: Purpose) {
  const { count, error: countError } = await db().from("media_assets").select("public_id", { count: "exact", head: true }).eq("status", "pending");
  if (countError) throw new StoreError("Counting unfinished uploads", countError);
  if ((count ?? 0) >= MAX_PENDING) return null;
  // raw files keep their extension in the public id, so a download is a .zip
  const publicId = `${newPublicId(FOLDER[purpose])}${purpose === "attachment" ? ".zip" : ""}`;
  const { error } = await db().from("media_assets").insert({ public_id: publicId, resource_type: resourceType, purpose });
  if (error) throw new StoreError("Recording an upload", error);
  return publicId;
}

/**
 * Checks an upload before a project uses it: it must be recorded here, be the
 * expected kind, and (the first time) Cloudinary must confirm the file exists
 * with an allowed format and size. Returns the asset as Cloudinary describes it,
 * never as the browser did.
 */
async function checkedAsset(publicId: string, resourceType: ResourceType, purpose: Purpose, limits: UploadLimits): Promise<AssetRow> {
  const field = purpose === "attachment" ? "attachments" : purpose;
  if (!ours(publicId)) throw new MediaProblem(field);
  const { data, error } = await db().from("media_assets").select("*").eq("public_id", publicId).maybeSingle();
  if (error) throw new StoreError("Reading an upload", error);
  const row = data as AssetRow | null;
  if (!row || row.status === "deleting" || row.resource_type !== resourceType || row.purpose !== purpose) throw new MediaProblem(field);
  if (row.status === "ready" || row.secure_url) return row;

  const asset = await findAsset(resourceType, "upload", publicId);
  const max = { media: resourceType === "video" ? limits.video : limits.image, poster: limits.image, audio: limits.audio, attachment: limits.attachment }[purpose];
  // raw files have no format or size of their own: a ZIP is known by its name and its first bytes
  const format = purpose === "attachment" ? "zip" : asset?.format;
  const shaped =
    purpose === "attachment"
      ? publicId.endsWith(".zip") && isZip(await firstBytes("raw", publicId).catch(() => new Uint8Array()))
      : purpose === "audio"
        ? asset?.is_audio === true
        : (asset?.width ?? 0) > 0 && (asset?.height ?? 0) > 0;
  const valid =
    asset &&
    asset.type === "upload" &&
    FORMATS[purpose].includes(format ?? "") &&
    asset.bytes > 0 &&
    asset.bytes <= max &&
    shaped &&
    asset.secure_url.startsWith(`https://res.cloudinary.com/${cloudinaryEnv().cloud}/${resourceType}/upload/`);
  if (!valid) {
    // it can't be used, so it goes now rather than in a day
    if (asset) await removeUnusedUploads([publicId]).catch(() => {});
    throw new MediaProblem(field);
  }
  const checked = {
    format,
    bytes: asset.bytes,
    width: asset.width || null,
    height: asset.height || null,
    version: asset.version,
    secure_url: asset.secure_url,
    duration: typeof asset.duration === "number" ? asset.duration : null,
  };
  const { error: saveError } = await db().from("media_assets").update(checked).eq("public_id", publicId).eq("status", "pending");
  if (saveError) throw new StoreError("Recording an upload's details", saveError);
  return { ...row, ...checked } as AssetRow;
}

/** Checks an uploaded relaxation track: real audio, an allowed format, within the size limit. */
export async function checkedAudio(publicId: string, limits: UploadLimits) {
  const row = await checkedAsset(publicId, "video", "audio", limits);
  return { publicId: row.public_id, src: row.secure_url!, format: row.format!, bytes: row.bytes!, duration: row.duration };
}

/** Checks each ZIP attachment, keeping the names typed in the editor but the address and size Cloudinary reports. */
export async function resolveAttachments(attachments: ProjectAttachment[], limits: UploadLimits): Promise<ProjectAttachment[]> {
  const resolved: ProjectAttachment[] = [];
  for (const a of attachments) {
    const row = await checkedAsset(a.publicId, "raw", "attachment", limits);
    resolved.push({ publicId: row.public_id, src: row.secure_url!, bytes: row.bytes!, label: a.label, filename: a.filename });
  }
  return resolved;
}

/**
 * Turns the media the editor sent into what gets saved. Uploads are checked as
 * above; anything without a public id must be exactly what the project already
 * had (a picture that ships with the site), since a URL alone proves nothing.
 */
export async function resolveMedia(media: ProjectMedia, existing: ProjectMedia | null, limits: UploadLimits): Promise<ProjectMedia> {
  const main = media.publicId ? await checkedAsset(media.publicId, media.type, "media", limits) : null;
  if (!main && !(existing && !existing.publicId && existing.type === media.type && existing.src === media.src)) throw new MediaProblem("media");
  const picture = main
    ? { src: main.secure_url!, width: main.width!, height: main.height!, publicId: main.public_id }
    : { src: existing!.src, width: existing!.width, height: existing!.height };
  if (media.type === "image") return { type: "image", ...picture, alt: media.alt };

  const cover = media.posterPublicId ? await checkedAsset(media.posterPublicId, "image", "poster", limits) : null;
  const keptCover = existing?.type === "video" && !existing.posterPublicId && existing.poster === media.poster;
  if (!cover && !keptCover) throw new MediaProblem("poster");
  return {
    type: "video",
    ...picture,
    alt: media.alt,
    poster: cover ? cover.secure_url! : media.poster,
    ...(cover && { posterPublicId: cover.public_id }),
  };
}

/**
 * Checks every picture and video in a prompt's gallery (and each video's cover)
 * the same way, keeping the descriptions and framing typed in the editor but the
 * addresses and sizes Cloudinary reports. Gallery items are always uploads.
 */
export async function resolveGallery(items: GalleryItem[], limits: UploadLimits): Promise<GalleryItem[]> {
  return Promise.all(
    items.map(async (item): Promise<GalleryItem> => {
      const main = await checkedAsset(item.publicId, item.type, "media", limits);
      const base = { src: main.secure_url!, publicId: main.public_id, width: main.width!, height: main.height!, alt: item.alt, focus: item.focus };
      if (item.type === "image") return { type: "image", ...base };
      const cover = await checkedAsset(item.posterPublicId, "image", "poster", limits);
      return { type: "video", ...base, poster: cover.secure_url!, posterPublicId: cover.public_id };
    })
  );
}

/** The upload ids a prompt's gallery uses: each picture or video, and each video's cover. */
export const galleryUploads = (items: GalleryItem[]) => items.flatMap((g) => (g.type === "video" ? [g.publicId, g.posterPublicId] : [g.publicId])).filter(Boolean);

/** The upload ids a project uses: its picture or video, the video's cover, and its ZIP downloads. */
export const uploadsOf = (project: { media: ProjectMedia; attachments?: ProjectAttachment[] }) =>
  [project.media.publicId, project.media.type === "video" ? project.media.posterPublicId : undefined, ...(project.attachments ?? []).map((a) => a.publicId)].filter(
    (id): id is string => Boolean(id)
  );

/**
 * Deletes uploads no project uses any more: just these (released by an edit or a
 * delete), or, without ids, whatever was left behind (see claim_unused_media).
 * The database marks them first, so a save can't attach one halfway through;
 * a file that fails to delete stays marked and is tried again later.
 */
export async function removeUnusedUploads(publicIds?: string[]) {
  if (publicIds && !publicIds.length) return 0;
  const { data, error } = await db().rpc("claim_unused_media", { p_public_ids: publicIds ?? null, p_limit: 20 });
  if (error) throw new StoreError("Claiming unused uploads", error);
  const deleted: string[] = [];
  for (const asset of (data ?? []) as AssetRow[]) {
    if (!ours(asset.public_id)) continue;
    try {
      await destroyAsset(asset.resource_type, "upload", asset.public_id);
      deleted.push(asset.public_id);
    } catch (problem) {
      console.error("An unused upload couldn't be deleted yet; the clean-up will try again.", problem instanceof Error ? problem.message : problem);
    }
  }
  if (deleted.length) {
    const { error: forgetError } = await db().from("media_assets").delete().in("public_id", deleted).eq("status", "deleting");
    if (forgetError) throw new StoreError("Forgetting deleted uploads", forgetError);
  }
  return deleted.length;
}
