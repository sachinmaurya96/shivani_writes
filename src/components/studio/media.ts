import type { Storage } from "@/lib/content";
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

/** Uploads a file and returns its address: straight to Vercel Blob when connected, or into public/uploads/. */
export async function uploadFile(file: File, storage: Storage, onProgress: (percent: number) => void): Promise<string> {
  if (storage === "blob") {
    const { upload } = await import("@vercel/blob/client");
    try {
      const blob = await upload(`projects/${file.name}`, file, {
        access: "public",
        handleUploadUrl: "/api/dashboard/upload",
        multipart: file.size > 8 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => onProgress(percentage),
      });
      return blob.url;
    } catch (error) {
      throw new Error(`The upload didn't finish. ${error instanceof Error ? error.message : ""}`.trim());
    }
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/dashboard/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 100);
    xhr.onload = () => {
      let data: { url?: string; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status < 300 && data.url) resolve(data.url);
      else reject(new Error(data.error ?? "The upload didn't finish. Try again."));
    };
    xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}
