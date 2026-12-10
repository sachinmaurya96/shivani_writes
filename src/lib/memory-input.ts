import type { MemoryFrame } from "./types";

/**
 * The checks a print has to pass before it's pinned to the memory wall. They
 * run on the server, on whatever arrived: the page's own limits (maxLength and
 * so on) are a convenience, not a guarantee.
 */
export const MEMORY_RULES = {
  words: 80,
  name: 24,
  /** The page sends a 600×600 JPEG of around 60 KB */
  photoBytes: 400 * 1024,
  minSide: 300,
  maxSide: 1200,
  /** How far takenAt may be from today, allowing for time zones */
  daysBack: 7,
  daysAhead: 1,
  /** The largest request body the endpoint reads */
  bodyBytes: 700 * 1024,
};

export const FRAMES: MemoryFrame[] = ["sakura", "wisteria", "maple", "snow"];
const MAX_SEED = 2147483647;

export interface MemorySubmission {
  photo: Uint8Array;
  width: number;
  height: number;
  frame: MemoryFrame;
  seed: number;
  words: string;
  name: string | null;
  takenAt: string;
}

export type MemoryCheck = { ok: true; memory: MemorySubmission } | { ok: false; error: string };

// links are how spam gets in; prints are for words
const LINK = /(https?:|www\.|[a-z0-9-]+\.(com|net|org|io|xyz|ru|cn|info|biz|top|link|site|online|shop|app|ly|me)\b)/i;
// control characters, zero-width and direction-changing characters
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'\u2019-]*$/u;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Tidies a bit of text: visible characters only, single spaces. Null if it isn't text at all. */
function tidy(value: unknown) {
  if (typeof value !== "string") return null;
  return value.normalize("NFC").replace(/\s+/g, " ").replace(HIDDEN, "").trim();
}

/** The width and height written in a JPEG's frame header, or null if it isn't a JPEG. */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    // markers without a length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (length < 2) return null;
    // SOF0–SOF15, except DHT (C4), JPG (C8) and DAC (CC)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      return width && height ? { width, height } : null;
    }
    i += 2 + length;
  }
  return null;
}

function decodePhoto(value: unknown): Uint8Array | null {
  if (typeof value !== "string" || !value.startsWith("data:image/jpeg;base64,")) return null;
  const base64 = value.slice("data:image/jpeg;base64,".length);
  if (base64.length > Math.ceil((MEMORY_RULES.photoBytes * 4) / 3) + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  return new Uint8Array(Buffer.from(base64, "base64"));
}

const dayNumber = (date: Date) => Math.floor(date.getTime() / 86400_000);

export function checkMemory(input: unknown, now = new Date()): MemoryCheck {
  const o = isObject(input) ? input : {};
  const fail = (error: string): MemoryCheck => ({ ok: false, error });

  // a field people never see: only a bot fills it in
  if (o.website !== undefined && o.website !== "") return fail("Couldn't pin it just now. Try again in a minute.");

  const photo = decodePhoto(o.photo);
  const size = photo && jpegSize(photo);
  if (!photo || !size || photo.length > MEMORY_RULES.photoBytes) return fail("The photo didn't come through properly. Take it again and try once more.");
  if (size.width !== size.height || size.width < MEMORY_RULES.minSide || size.width > MEMORY_RULES.maxSide) return fail("The photo should be a square print from the booth.");

  if (typeof o.frame !== "string" || !FRAMES.includes(o.frame as MemoryFrame)) return fail("Pick one of the flower frames.");
  if (typeof o.seed !== "number" || !Number.isInteger(o.seed) || o.seed < 0 || o.seed > MAX_SEED) return fail("The print didn't come through properly. Try again.");

  const words = tidy(o.words ?? "");
  if (words === null) return fail("The words on the print didn't come through. Try again.");
  if ([...words].length > MEMORY_RULES.words) return fail(`Keep the words under ${MEMORY_RULES.words} characters.`);
  if (LINK.test(words)) return fail("Prints can't hold links. Write a few words instead.");

  const name = o.name === undefined || o.name === null ? "" : tidy(o.name);
  if (name === null || [...name].length > MEMORY_RULES.name) return fail(`Keep your name under ${MEMORY_RULES.name} characters.`);
  if (name && (!NAME.test(name) || LINK.test(name))) return fail("Sign with your first name, in letters.");

  const takenAt = typeof o.takenAt === "string" ? o.takenAt : "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(takenAt);
  const day = match && new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const real = day && day.toISOString().slice(0, 10) === takenAt;
  const offset = real ? dayNumber(day) - dayNumber(now) : NaN;
  if (!(offset >= -MEMORY_RULES.daysBack && offset <= MEMORY_RULES.daysAhead)) return fail("The date on the print isn't right. Check your device's clock and try again.");

  return {
    ok: true,
    memory: { photo, width: size.width, height: size.height, frame: o.frame as MemoryFrame, seed: o.seed, words, name: name || null, takenAt },
  };
}
