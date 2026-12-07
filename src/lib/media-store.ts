import "server-only";
import { destroyAsset, findAsset, FOLDERS, newPublicId, type ResourceType } from "./cloudinary";
import { db, StoreError } from "./db";
import { cloudinaryEnv } from "./env";
import type { ProjectMedia, UploadLimits } from "./types";

/**
 * The project uploads the dashboard sent to Cloudinary, tracked in the
 * media_assets table from the moment an upload is allowed. Only files recorded
 * there, inside the site's own Cloudinary folder, are ever deleted.
 */
export type Purpose = "media" | "poster";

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
}

const FORMATS: Record<ResourceType, string[]> = { image: ["jpg", "png", "webp", "avif", "gif"], video: ["mp4", "webm"] };
/** Uploads allowed but not used yet; past this, finish or remove some first */
const MAX_PENDING = 100;

const ours = (publicId: string) => publicId.startsWith(`${FOLDERS.projects}/`);

/** The upload didn't arrive, isn't the kind expected, or isn't one of ours. */
export class MediaProblem extends Error {
  constructor(readonly field: "media" | "poster") {
    super(`The ${field} upload couldn't be used`);
    this.name = "MediaProblem";
  }
}

/** Records a new upload and returns the public id it must use, or null when too many are unfinished. */
export async function reserveUpload(resourceType: ResourceType, purpose: Purpose) {
  const { count, error: countError } = await db().from("media_assets").select("public_id", { count: "exact", head: true }).eq("status", "pending");
  if (countError) throw new StoreError("Counting unfinished uploads", countError);
  if ((count ?? 0) >= MAX_PENDING) return null;
  const publicId = newPublicId(FOLDERS.projects);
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
  const field = purpose === "poster" ? "poster" : "media";
  if (!ours(publicId)) throw new MediaProblem(field);
  const { data, error } = await db().from("media_assets").select("*").eq("public_id", publicId).maybeSingle();
  if (error) throw new StoreError("Reading an upload", error);
  const row = data as AssetRow | null;
  if (!row || row.status === "deleting" || row.resource_type !== resourceType || row.purpose !== purpose) throw new MediaProblem(field);
  if (row.status === "ready" || row.secure_url) return row;

  const asset = await findAsset(resourceType, "upload", publicId);
  const max = resourceType === "video" ? limits.video : limits.image;
  const valid =
    asset &&
    asset.type === "upload" &&
    FORMATS[resourceType].includes(asset.format) &&
    asset.bytes > 0 &&
    asset.bytes <= max &&
    asset.width > 0 &&
    asset.height > 0 &&
    asset.secure_url.startsWith(`https://res.cloudinary.com/${cloudinaryEnv().cloud}/${resourceType}/upload/`);
  if (!valid) {
    // it can't be used, so it goes now rather than in a day
    if (asset) await removeUnusedUploads([publicId]).catch(() => {});
    throw new MediaProblem(field);
  }
  const checked = { format: asset.format, bytes: asset.bytes, width: asset.width, height: asset.height, version: asset.version, secure_url: asset.secure_url };
  const { error: saveError } = await db().from("media_assets").update(checked).eq("public_id", publicId).eq("status", "pending");
  if (saveError) throw new StoreError("Recording an upload's details", saveError);
  return { ...row, ...checked };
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

/** The upload ids a project uses. */
export const uploadsOf = (media: ProjectMedia) => [media.publicId, media.type === "video" ? media.posterPublicId : undefined].filter((id): id is string => Boolean(id));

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
