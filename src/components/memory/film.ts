// Turning a camera frame into an instant photo, and a finished print into a PNG.

import { frameDocument, PRINT, type FrameStyle } from "./frames";

export interface Memory {
  id: string;
  photo: string;
  frame: FrameStyle;
  seed: number;
  words: string;
  takenAt: number;
}

const PHOTO_SIZE = 900;

/**
 * Crops the middle square of a frame and gives it a soft instant-film look:
 * lifted shadows, a warm blush, a gentle vignette and a little grain.
 */
export function develop(source: CanvasImageSource, width: number, height: number, mirror: boolean) {
  const side = Math.min(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  if (mirror) {
    ctx.translate(PHOTO_SIZE, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);

  const image = ctx.getImageData(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  const d = image.data;
  const mid = PHOTO_SIZE / 2;
  for (let y = 0; y < PHOTO_SIZE; y++) {
    const dy = (y - mid) / mid;
    for (let x = 0; x < PHOTO_SIZE; x++) {
      const i = (y * PHOTO_SIZE + x) * 4;
      const dx = (x - mid) / mid;
      const v = 1 - 0.2 * (dx * dx + dy * dy);
      const grain = (Math.random() - 0.5) * 9;
      d[i] = (22 + d[i] * 0.88) * 1.05 * v + grain;
      d[i + 1] = (16 + d[i + 1] * 0.88) * v + grain;
      d[i + 2] = (24 + d[i + 2] * 0.85) * 0.97 * v + grain;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.9);
}

export function formatTakenAt(t: number) {
  return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't load the picture"));
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A smaller copy of a photo, for pinning it to the memory wall. */
export async function shrinkPhoto(src: string, size = 600) {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(img, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** Draws the whole print (paper, photo, flowers, words, date) at twice its size, as a PNG. */
export async function renderMemory(m: Memory): Promise<Blob> {
  const { width: W, height: H, photo, words } = PRINT;
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  const paper = ctx.createLinearGradient(0, 0, 0, H);
  paper.addColorStop(0, "#fffdf9");
  paper.addColorStop(1, "#fbf3ea");
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 18);
  ctx.fill();

  const [picture, flowers] = await Promise.all([
    loadImage(m.photo),
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(frameDocument(m.frame, m.seed))}`),
  ]);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photo.x, photo.y, photo.size, photo.size, 6);
  ctx.clip();
  ctx.drawImage(picture, photo.x, photo.y, photo.size, photo.size);
  ctx.strokeStyle = "rgba(60, 30, 40, 0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.drawImage(flowers, 0, 0, W, H);

  await Promise.all([document.fonts.load('600 44px "Caveat Variable"'), document.fonts.load('600 13px "Figtree Variable"')]);
  const text = m.words.trim();
  if (text) {
    ctx.fillStyle = "#4a2a3d";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // shrink the writing until it fits on two lines
    for (let size = 46; size >= 26; size -= 2) {
      ctx.font = `600 ${size}px "Caveat Variable", cursive`;
      const lines = wrap(ctx, text, words.width);
      if (lines.length <= 2 || size === 26) {
        const shown = lines.slice(0, 2);
        const lineHeight = size * 1.12;
        const top = words.y + words.height / 2 - ((shown.length - 1) * lineHeight) / 2;
        shown.forEach((l, i) => ctx.fillText(l, W / 2, top + i * lineHeight));
        break;
      }
    }
  }

  ctx.textBaseline = "alphabetic";
  ctx.font = '600 13px "Figtree Variable", sans-serif';
  ctx.fillStyle = "#a8899a";
  ctx.textAlign = "right";
  ctx.fillText(formatTakenAt(m.takenAt).toUpperCase(), W - photo.x, H - 26);
  ctx.font = '600 24px "Caveat Variable", cursive';
  ctx.fillStyle = "#c8467a";
  ctx.textAlign = "left";
  ctx.fillText("shivani's garden", photo.x, H - 24);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't save the picture"))), "image/png")
  );
}

/** Hands the browser a file to save. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function downloadMemory(m: Memory, name = `a-beautiful-memory-${new Date(m.takenAt).toISOString().slice(0, 10)}.png`) {
  saveFile(await renderMemory(m), name);
}

/** Two soft clicks, like a shutter opening and closing. */
export function shutterSound() {
  try {
    const ac = new AudioContext();
    const length = Math.floor(ac.sampleRate * 0.05);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    const tone = ac.createBiquadFilter();
    tone.type = "bandpass";
    tone.frequency.value = 2600;
    const gain = ac.createGain();
    gain.gain.value = 0.22;
    tone.connect(gain).connect(ac.destination);
    for (const at of [0, 0.075]) {
      const click = ac.createBufferSource();
      click.buffer = buffer;
      click.connect(tone);
      click.start(ac.currentTime + at);
    }
    setTimeout(() => void ac.close(), 400);
  } catch {
    // no sound is fine
  }
}
