import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isSignedIn } from "@/lib/auth";
import { canSave, storage } from "@/lib/content";
import { MAX_UPLOAD_MB, MEDIA_TYPES, slugify } from "@/lib/project-draft";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
};
const MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const fail = (error: string, status: number) => Response.json({ error }, { status });

/**
 * Uploads from the project editor.
 * - With Vercel Blob, the browser sends the file straight to the store; this
 *   only hands out a short-lived permission to do so, after checking the session.
 * - Without it, the file comes here and is saved in public/uploads/.
 */
export async function POST(request: Request) {
  if (!(await isSignedIn())) return fail("You were signed out. Sign in again to upload.", 401);

  if (storage() === "blob") {
    try {
      const body = (await request.json()) as HandleUploadBody;
      const result = await handleUpload({
        body,
        request,
        onBeforeGenerateToken: async (pathname) => {
          if (!pathname.startsWith("projects/")) throw new Error("Uploads go in the projects folder.");
          return {
            allowedContentTypes: MEDIA_TYPES,
            maximumSizeInBytes: MAX_BYTES,
            addRandomSuffix: true,
            cacheControlMaxAge: 60 * 60 * 24 * 365,
          };
        },
      });
      return Response.json(result);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "The upload couldn't start.", 400);
    }
  }

  if (!canSave()) return fail("This copy of the site can't save files. Connect Vercel Blob to upload here.", 503);
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) return fail("No file arrived. Try again.", 400);
  const extension = EXTENSIONS[file.type];
  if (!extension) return fail("Use a JPG, PNG, WebP, AVIF or GIF image, or an MP4 or WebM video.", 415);
  if (file.size > MAX_BYTES) return fail(`That file is over ${MAX_UPLOAD_MB} MB. Try a shorter or smaller one.`, 413);

  const name = `${slugify(file.name.replace(/\.[^.]+$/, "")) || "upload"}-${randomBytes(4).toString("hex")}.${extension}`;
  const folder = path.join(process.cwd(), "public", "uploads");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, name), Buffer.from(await file.arrayBuffer()));
  return Response.json({ url: `/uploads/${name}` });
}
