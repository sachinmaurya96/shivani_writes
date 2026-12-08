/**
 * The rules for a relaxation track's details, checked as you type in the
 * dashboard and again on the server.
 */
export const TRACK_LIMITS = { title: 90, description: 240 };

/** What browsers call the audio files the music section takes */
export const AUDIO_TYPES = ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/wave", "audio/ogg", "audio/flac", "audio/x-flac"];
export const AUDIO_EXTENSIONS = ["mp3", "m4a", "aac", "wav", "ogg", "flac"];

/** Audio by its type, or by its name when the browser doesn't say (the server then asks Cloudinary what it really is) */
export const isAudioFile = (name: string, type: string) =>
  AUDIO_TYPES.includes(type) || ((type === "" || type === "application/octet-stream") && AUDIO_EXTENSIONS.includes(name.split(".").pop()?.toLowerCase() ?? ""));

/** "02 - rain_on-leaves.mp3" → "Rain on leaves" */
export function titleFromFilename(name: string) {
  const words = name.replace(/\.[^.]+$/, "").replace(/^\d+\s*[-.]\s*/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, TRACK_LIMITS.title);
}

export interface TrackDetails {
  title: string;
  description: string;
}

const tidy = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max).replace(/\s+/g, " ").trim() : "");

/** The details, tidied, or what needs fixing. */
export function checkTrack(input: unknown): { details: TrackDetails; error: null } | { details: null; error: string } {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const title = tidy(o.title, 1000);
  const description = tidy(o.description, 2000);
  if (!title) return { details: null, error: "Give the track a title." };
  if (title.length > TRACK_LIMITS.title) return { details: null, error: `Keep the title under ${TRACK_LIMITS.title} characters.` };
  if (description.length > TRACK_LIMITS.description) return { details: null, error: `Keep the description under ${TRACK_LIMITS.description} characters.` };
  return { details: { title, description }, error: null };
}
