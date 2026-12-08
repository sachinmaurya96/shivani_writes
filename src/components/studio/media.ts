import { slugify } from "@/lib/project-draft";

/** Longest side of an uploaded picture; bigger ones are scaled down before upload. */
const MAX_EDGE = 2400;

const canvasBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));

/** "My Shot.PNG" + image/webp → "my-shot.webp" */
function rename(name: string, type: string, suffix = "") {
  const base = slugify(name.replace(/\.[^.]+$/, "")) || "upload";
  return `${base}${suffix}.${type.split("/")[1] === "jpeg" ? "jpg" : type.split("/")[1]}`;
}

/** Scales a picture down if it's huge and saves it as WebP, so pages stay quick. GIFs stay as they are, to keep moving. */
export async function preparePicture(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That picture couldn't be opened. Try a JPG, PNG or WebP.");
  });
  const { width, height } = bitmap;
  if (file.type === "image/gif") {
    bitmap.close();
    return { file, width, height };
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await canvasBlob(canvas, 0.86);
  // keep the original when re-saving wouldn't make it any smaller
  if (!blob || (scale === 1 && blob.size >= file.size)) return { file: new File([file], rename(file.name, file.type), { type: file.type }), width, height };
  return { file: new File([blob], rename(file.name, blob.type), { type: blob.type }), width: canvas.width, height: canvas.height };
}

function once(video: HTMLVideoElement, event: string) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The video took too long to open.")), 15000);
    video.addEventListener(event, () => (clearTimeout(timer), resolve()), { once: true });
    video.addEventListener("error", () => (clearTimeout(timer), reject(new Error("This browser can't open that video. Try an MP4 (H.264) or WebM file."))), { once: true });
  });
}

/** Reads a video's size and grabs a frame a moment in as its cover (when the browser allows it). */
export async function videoCover(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await once(video, "loadedmetadata");
    const { videoWidth: width, videoHeight: height } = video;
    let cover: File | null = null;
    try {
      video.currentTime = Math.min(1, (video.duration || 0) / 4);
      await once(video, "seeked");
      const scale = Math.min(1, 1600 / width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await canvasBlob(canvas, 0.85);
      if (blob) cover = new File([blob], rename(file.name, blob.type, "-cover"), { type: blob.type });
    } catch {
      // some browsers won't hand over a frame; the editor asks for a cover instead
    }
    return { width, height, cover };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type UploadPurpose = "media" | "poster" | "audio" | "attachment";

/** A file now in Cloudinary. The server checks it again before anything can use it. */
export interface Uploaded {
  publicId: string;
  src: string;
  width: number;
  height: number;
  bytes: number;
}

interface Ticket {
  url: string;
  fields: Record<string, string | number>;
  publicId: string;
  chunkBytes: number;
}

async function askToUpload(file: File, purpose: UploadPurpose): Promise<Ticket> {
  let res: Response;
  try {
    res = await fetch("/api/dashboard/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose, type: file.type, name: file.name, bytes: file.size }),
    });
  } catch {
    throw new Error("The upload couldn't start. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "The upload couldn't start. Try again.");
  return data as Ticket;
}

/** One request to Cloudinary: the whole file, or one piece of a big one. `onSent` gets how much of it has gone, 0 to 1. */
function send(ticket: Ticket, part: Blob, headers: Record<string, string>, onSent: (share: number) => void) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", ticket.url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    // the request is a little bigger than the file (the signed fields), so measure against its own total
    xhr.upload.onprogress = (e) => e.lengthComputable && onSent(e.loaded / e.total);
    xhr.onload = () => {
      let data: { error?: { message?: string } } & Record<string, unknown> = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status < 300) resolve(data);
      else reject(new Error(data.error?.message ? `Cloudinary didn't take the file: ${data.error.message}` : "The upload didn't finish. Try again."));
    };
    xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    const form = new FormData();
    for (const [name, value] of Object.entries(ticket.fields)) form.append(name, String(value));
    form.append("file", part, "upload");
    xhr.send(form);
  });
}

/**
 * Uploads a file straight to Cloudinary, with permission (a signature) from the
 * server first. Big videos go in pieces, so a hiccup doesn't lose the whole file.
 */
export async function uploadFile(file: File, purpose: UploadPurpose, onProgress: (percent: number) => void): Promise<Uploaded> {
  const ticket = await askToUpload(file, purpose);
  let result: Record<string, unknown> = {};
  if (file.size <= ticket.chunkBytes) {
    result = await send(ticket, file, {}, (share) => onProgress(share * 100));
  } else {
    const uploadId = `${ticket.publicId.split("/").pop()}-${Date.now()}`;
    for (let start = 0; start < file.size; start += ticket.chunkBytes) {
      const end = Math.min(start + ticket.chunkBytes, file.size);
      result = await send(ticket, file.slice(start, end), { "X-Unique-Upload-Id": uploadId, "Content-Range": `bytes ${start}-${end - 1}/${file.size}` }, (share) =>
        onProgress(((start + share * (end - start)) / file.size) * 100)
      );
    }
  }
  if (result.public_id !== ticket.publicId || typeof result.secure_url !== "string") throw new Error("The upload didn't finish. Try again.");
  return { publicId: ticket.publicId, src: result.secure_url, width: Number(result.width) || 0, height: Number(result.height) || 0, bytes: Number(result.bytes) || file.size };
}

/** Lets go of an upload the editor no longer needs. The server deletes it only if no project uses it. */
export function dropUpload(publicId: string) {
  fetch("/api/dashboard/upload", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicId }),
    keepalive: true,
  }).catch(() => {});
}
