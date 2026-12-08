import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cloudinaryEnv } from "./env";

/**
 * Cloudinary, spoken to directly over its REST API. Everything that needs the
 * API secret (signing uploads, deleting, signing private photo addresses)
 * happens here, on the server.
 *
 * - Project pictures and videos are public assets under shivani-garden/projects/.
 *   The browser uploads them straight to Cloudinary with parameters signed here.
 * - Memory-wall photos are "authenticated" assets under shivani-garden/memories/:
 *   without a signed address there is no way to fetch them, so a pending photo
 *   can't be seen by guessing its URL.
 */

export const FOLDERS = {
  projects: "shivani-garden/projects",
  memories: "shivani-garden/memories",
  music: "shivani-garden/music",
  attachments: "shivani-garden/attachments",
} as const;
export const PRESETS = {
  image: "garden_project_image",
  video: "garden_project_video",
  memory: "garden_memory",
  audio: "garden_track_audio",
  attachment: "garden_attachment",
} as const;

const MB = 1024 * 1024;

/** Upload presets the uploads must go through. `npm run setup:cloudinary` creates or updates them to match. */
export const PRESET_SETTINGS: Record<string, Record<string, string | boolean>> = {
  [PRESETS.image]: {
    unsigned: false,
    type: "upload",
    allowed_formats: "jpg,png,webp,avif,gif",
    asset_folder: FOLDERS.projects,
    tags: "shivani-garden,project",
    overwrite: false,
    use_filename: false,
    unique_filename: false,
    discard_original_filename: true,
  },
  [PRESETS.video]: {
    unsigned: false,
    type: "upload",
    allowed_formats: "mp4,webm",
    asset_folder: FOLDERS.projects,
    tags: "shivani-garden,project",
    overwrite: false,
    use_filename: false,
    unique_filename: false,
    discard_original_filename: true,
  },
  // relaxation music: Cloudinary keeps audio as "video" resources
  [PRESETS.audio]: {
    unsigned: false,
    type: "upload",
    allowed_formats: "mp3,m4a,wav,ogg,aac,flac",
    asset_folder: FOLDERS.music,
    tags: "shivani-garden,music",
    overwrite: false,
    use_filename: false,
    unique_filename: false,
    discard_original_filename: true,
  },
  // ZIP downloads on projects, kept as "raw" files with their .zip extension in the public id
  [PRESETS.attachment]: {
    unsigned: false,
    type: "upload",
    asset_folder: FOLDERS.attachments,
    tags: "shivani-garden,attachment",
    overwrite: false,
    use_filename: false,
    unique_filename: false,
    discard_original_filename: true,
  },
  [PRESETS.memory]: {
    unsigned: false,
    type: "authenticated",
    allowed_formats: "jpg",
    asset_folder: FOLDERS.memories,
    tags: "shivani-garden,memory",
    overwrite: false,
    use_filename: false,
    unique_filename: false,
    discard_original_filename: true,
  },
};

/** The free plan's file size limits, used if the account's own can't be read. Paid plans allow more. */
export const FREE_PLAN_LIMITS = { image: 10 * MB, video: 100 * MB, audio: 50 * MB, attachment: 10 * MB };
/** The most this site asks for, whatever the plan. */
export const APP_LIMITS = { image: 20 * MB, video: 100 * MB, audio: 50 * MB, attachment: 50 * MB };

/** "raw" is how Cloudinary keeps files it doesn't transform, like ZIPs; audio counts as "video". */
export type ResourceType = "image" | "video" | "raw";
export type DeliveryType = "upload" | "authenticated";

/** What Cloudinary says about an asset (only the parts used here). */
export interface CloudinaryAsset {
  public_id: string;
  resource_type: ResourceType;
  type: DeliveryType;
  format: string;
  version: number;
  bytes: number;
  width: number;
  height: number;
  secure_url: string;
  /** Audio and video, in seconds */
  duration?: number;
  /** True for audio-only "video" resources */
  is_audio?: boolean;
}

/** A random, unguessable public id inside one of the folders above. */
export function newPublicId(folder: string) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const id = [...randomBytes(24)].map((b) => alphabet[b % alphabet.length]).join("");
  return `${folder}/${id}`;
}

/** Cloudinary's request signature: the parameters sorted and joined, then the secret, hashed with SHA-1. */
export function signParams(params: Record<string, string | number>, secret = cloudinaryEnv().apiSecret) {
  const payload = Object.keys(params)
    .filter((key) => params[key] !== "" && params[key] != null)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(payload + secret).digest("hex");
}

const now = () => Math.floor(Date.now() / 1000);
const encodeId = (publicId: string) => publicId.split("/").map(encodeURIComponent).join("/");

/**
 * Everything the browser needs to upload one file straight to Cloudinary. The
 * signature covers the preset (allowed formats, folder, no overwriting) and the
 * exact public id, so the browser can't put the file anywhere else. Cloudinary
 * refuses the signature after an hour.
 */
export function uploadTicket(resourceType: ResourceType, publicId: string, preset: string = resourceType === "video" ? PRESETS.video : resourceType === "raw" ? PRESETS.attachment : PRESETS.image) {
  const { cloud, apiKey } = cloudinaryEnv();
  const params = { public_id: publicId, timestamp: now(), upload_preset: preset };
  return {
    url: `https://api.cloudinary.com/v1_1/${cloud}/${resourceType}/upload`,
    fields: { ...params, api_key: apiKey, signature: signParams(params) },
  };
}

async function admin(path: string, init?: RequestInit) {
  const { cloud, apiKey, apiSecret } = cloudinaryEnv();
  return fetch(`https://api.cloudinary.com/v1_1/${cloud}${path}`, {
    ...init,
    cache: "no-store",
    headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`, ...init?.headers },
  });
}

/** Signed calls to the upload API (uploading from the server, deleting). `file` may also be a URL for Cloudinary to fetch. */
async function signedPost(path: string, params: Record<string, string | number>, file?: Blob | string) {
  const { cloud, apiKey } = cloudinaryEnv();
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.set(key, String(value));
  form.set("api_key", apiKey);
  form.set("signature", signParams(params));
  if (typeof file === "string") form.set("file", file);
  else if (file) form.set("file", file, "upload");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}${path}`, { method: "POST", body: form, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Cloudinary ${path} failed (${res.status}): ${data?.error?.message ?? "no details"}`);
  return data;
}

/** Looks an asset up with the Admin API, or null if there's no such asset. */
export async function findAsset(resourceType: ResourceType, type: DeliveryType, publicId: string): Promise<CloudinaryAsset | null> {
  const res = await admin(`/resources/${resourceType}/${type}/${encodeId(publicId)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Cloudinary lookup failed (${res.status})`);
  return (await res.json()) as CloudinaryAsset;
}

/** Deletes an asset and clears it from the CDN. Already gone counts as done. */
export async function destroyAsset(resourceType: ResourceType, type: DeliveryType, publicId: string) {
  const data = await signedPost(`/${resourceType}/destroy`, { public_id: publicId, type, invalidate: "true", timestamp: now() });
  if (data.result !== "ok" && data.result !== "not found") throw new Error(`Cloudinary couldn't delete an asset: ${data.result}`);
}

/**
 * A short-lived, signed address that downloads an uploaded file through
 * Cloudinary's API, saved as `filename`. It works even while the account blocks
 * public delivery of ZIP files (a Security setting on the free plan).
 */
export function signedDownloadUrl(resourceType: ResourceType, publicId: string, filename?: string, seconds = 600) {
  const { cloud, apiKey } = cloudinaryEnv();
  const params: Record<string, string | number> = {
    public_id: publicId,
    type: "upload",
    expires_at: now() + seconds,
    timestamp: now(),
    ...(filename && { attachment: "true", target_filename: filename }),
  };
  const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), api_key: apiKey, signature: signParams(params) });
  return `https://api.cloudinary.com/v1_1/${cloud}/${resourceType}/download?${query}`;
}

/** The first few bytes of an uploaded file, to check what it really is. */
export async function firstBytes(resourceType: ResourceType, publicId: string, count = 8) {
  const res = await fetch(signedDownloadUrl(resourceType, publicId), {
    cache: "no-store",
    headers: { Range: `bytes=0-${count - 1}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok || !res.body) throw new Error(`Couldn't read an upload (${res.status})`);
  const reader = res.body.getReader();
  const bytes: number[] = [];
  while (bytes.length < count) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes.push(...value.slice(0, count - bytes.length));
  }
  // not awaited: Next.js may tee fetch responses, and cancelling one side of a tee waits for the other forever
  reader.cancel().catch(() => {});
  return new Uint8Array(bytes);
}

/** Uploads a project file from the server (the import script), through the same presets as the dashboard. */
export async function uploadProjectFile(file: Blob | string, resourceType: ResourceType, publicId: string): Promise<CloudinaryAsset> {
  return signedPost(`/${resourceType}/upload`, { public_id: publicId, timestamp: now(), upload_preset: resourceType === "video" ? PRESETS.video : PRESETS.image }, file);
}

/** Uploads a memory-wall photo from the server as a private (authenticated) asset. */
export async function uploadPrivatePhoto(photo: Uint8Array, publicId: string): Promise<CloudinaryAsset> {
  return signedPost(
    "/image/upload",
    { public_id: publicId, timestamp: now(), upload_preset: PRESETS.memory, type: "authenticated" },
    new Blob([new Uint8Array(photo)], { type: "image/jpeg" })
  );
}

/**
 * A signed address for a private (authenticated) photo. The signature covers the
 * transformation and the public id, so nobody can make one for another photo,
 * or ask for other sizes of this one.
 */
export function privatePhotoUrl(photo: { publicId: string; version: number; format: string }, transformation = "f_auto,q_auto") {
  const { cloud, apiSecret } = cloudinaryEnv();
  const source = `${encodeId(photo.publicId)}.${photo.format}`;
  const toSign = [transformation, source].filter(Boolean).join("/");
  const signature = createHash("sha1").update(toSign + apiSecret).digest("base64url").slice(0, 8);
  return `https://res.cloudinary.com/${cloud}/image/authenticated/s--${signature}--/${transformation ? `${transformation}/` : ""}v${photo.version}/${source}`;
}

/** The account's real upload size limits, capped at what this site needs. */
export async function readUploadLimits() {
  try {
    const res = await admin("/usage");
    if (!res.ok) throw new Error(`usage ${res.status}`);
    const { media_limits: limits } = (await res.json()) as {
      media_limits?: { image_max_size_bytes?: number; video_max_size_bytes?: number; raw_max_size_bytes?: number };
    };
    return {
      image: Math.min(APP_LIMITS.image, limits?.image_max_size_bytes ?? FREE_PLAN_LIMITS.image),
      video: Math.min(APP_LIMITS.video, limits?.video_max_size_bytes ?? FREE_PLAN_LIMITS.video),
      audio: Math.min(APP_LIMITS.audio, limits?.video_max_size_bytes ?? FREE_PLAN_LIMITS.video),
      attachment: Math.min(APP_LIMITS.attachment, limits?.raw_max_size_bytes ?? FREE_PLAN_LIMITS.attachment),
    };
  } catch (error) {
    console.error("Couldn't read Cloudinary's upload limits; using the free plan's", error instanceof Error ? error.message : error);
    return { ...FREE_PLAN_LIMITS };
  }
}

/** The presets as Cloudinary has them now, for the setup script. */
export async function readPreset(name: string) {
  const res = await admin(`/upload_presets/${encodeURIComponent(name)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Couldn't read the preset ${name} (${res.status})`);
  return (await res.json()) as { name: string; unsigned: boolean; settings: Record<string, unknown> };
}

/** Creates or updates one upload preset to match PRESET_SETTINGS. */
export async function writePreset(name: string, exists: boolean) {
  const body = new URLSearchParams({ name });
  for (const [key, value] of Object.entries(PRESET_SETTINGS[name])) body.set(key, String(value));
  const res = await admin(exists ? `/upload_presets/${encodeURIComponent(name)}` : "/upload_presets", {
    method: exists ? "PUT" : "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Couldn't save the preset ${name} (${res.status}): ${data?.error?.message ?? "no details"}`);
}
