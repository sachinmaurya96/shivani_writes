import { isSignedIn } from "@/lib/auth";
import { PRESETS, uploadTicket, type ResourceType } from "@/lib/cloudinary";
import { isOurUpload, removeUnusedUploads, reserveUpload, type Purpose } from "@/lib/media-store";
import { IMAGE_TYPES, isZipFile, POSTER_TYPES, VIDEO_TYPES } from "@/lib/project-draft";
import { isAudioFile } from "@/lib/track-draft";
import { isSameOrigin } from "@/lib/request";
import { uploadLimits } from "@/lib/uploads";

/** Big videos go up in pieces of this size (Cloudinary's chunked upload), which survives flaky connections better. */
const CHUNK_BYTES = 20 * 1024 * 1024;

const fail = (error: string, status: number) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Signed in, and asked from a page on this site. */
async function refused(request: Request) {
  if (!isSameOrigin(request.headers)) return fail("Uploads only work from the dashboard.", 403);
  if (!(await isSignedIn())) return fail("You were signed out. Sign in again to upload.", 401);
  return null;
}

async function body(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const text = await request.text();
  if (text.length > 2000) return null;
  try {
    const data: unknown = JSON.parse(text);
    return data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Permission for one upload, straight from the browser to Cloudinary: the file
 * itself never passes through here. Checks the session, the kind of file and
 * its size, records the upload, and signs its exact destination.
 */
export async function POST(request: Request) {
  const no = await refused(request);
  if (no) return no;
  const data = await body(request);
  const purpose = data?.purpose as Purpose;
  const type = typeof data?.type === "string" ? data.type : "";
  const name = typeof data?.name === "string" ? data.name.slice(0, 300) : "";
  const bytes = typeof data?.bytes === "number" ? data.bytes : NaN;
  if (!["media", "poster", "audio", "attachment"].includes(purpose)) return fail("That upload request didn't make sense. Reload the page and try again.", 400);

  // what kind of file this purpose takes, and where Cloudinary keeps it
  let resourceType: ResourceType;
  let preset: string;
  let kind: string;
  if (purpose === "audio") {
    if (!isAudioFile(name, type)) return fail("Use an MP3, M4A, WAV, OGG, AAC or FLAC audio file.", 415);
    [resourceType, preset, kind] = ["video", PRESETS.audio, "track"];
  } else if (purpose === "attachment") {
    if (!isZipFile(name, type)) return fail("Attach ZIP files only (a name ending in .zip).", 415);
    [resourceType, preset, kind] = ["raw", PRESETS.attachment, "ZIP file"];
  } else {
    const allowed = purpose === "poster" ? POSTER_TYPES : [...IMAGE_TYPES, ...VIDEO_TYPES];
    if (!allowed.includes(type)) {
      return fail(purpose === "poster" ? "Use a JPG, PNG, WebP or AVIF picture for the cover." : "Use a JPG, PNG, WebP, AVIF or GIF picture, or an MP4 or WebM video.", 415);
    }
    resourceType = VIDEO_TYPES.includes(type) ? "video" : "image";
    preset = resourceType === "video" ? PRESETS.video : PRESETS.image;
    kind = resourceType === "video" ? "video" : "picture";
  }
  const limits = await uploadLimits();
  const max = purpose === "audio" ? limits.audio : purpose === "attachment" ? limits.attachment : resourceType === "video" ? limits.video : limits.image;
  if (!Number.isInteger(bytes) || bytes <= 0) return fail("That file looks empty. Try another one.", 400);
  if (bytes > max) return fail(`That file is over ${Math.floor(max / 1048576)} MB, the most allowed for a ${kind}.`, 413);

  try {
    const publicId = await reserveUpload(resourceType, purpose);
    if (!publicId) return fail("There are too many unfinished uploads. Save or remove some, then try again.", 429);
    return Response.json({ ...uploadTicket(resourceType, publicId, preset), publicId, chunkBytes: CHUNK_BYTES }, { headers: { "Cache-Control": "no-store" } });
  } catch (problem) {
    console.error("An upload couldn't start.", problem instanceof Error ? problem.message : problem);
    return fail("The upload couldn't start. Wait a moment and try again.", 503);
  }
}

/** The editor dropping an upload it no longer wants. It's deleted only if no project uses it. */
export async function DELETE(request: Request) {
  const no = await refused(request);
  if (no) return no;
  const publicId = (await body(request))?.publicId;
  if (typeof publicId !== "string" || !isOurUpload(publicId) || !/^[a-z0-9/_.-]{1,255}$/i.test(publicId)) {
    return fail("That isn't one of your uploads.", 400);
  }
  try {
    await removeUnusedUploads([publicId]);
  } catch (problem) {
    // left for the clean-up to retry
    console.error("A dropped upload couldn't be deleted yet.", problem instanceof Error ? problem.message : problem);
  }
  return new Response(null, { status: 204 });
}
