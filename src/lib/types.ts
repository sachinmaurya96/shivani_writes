import type { SocialKey } from "./site";

/** The shape every post must have. Your backend should return this. */
export interface Post {
  slug: string;
  title: string;
  excerpt: string;
  platform: SocialKey;
  /** Link to the original on Substack / Medium / X / LinkedIn */
  url: string;
  /** ISO date, e.g. "2026-11-20" */
  date: string;
  readingMinutes: number;
  tags: string[];
  featured?: boolean;
  /** Optional cover image URL */
  cover?: string;
  /** Paragraphs shown in the on-site reading view. Leave empty to link out only. */
  body?: string[];
}

/** The flower frame around a memory print. */
export type MemoryFrame = "sakura" | "wisteria" | "maple";

/** A print someone pinned to the wall on the memory page. Your backend should return these. */
export interface WallMemory {
  id: string;
  /** URL of the square photo */
  photo: string;
  frame: MemoryFrame;
  /** Seeds the garland so it looks the same every time */
  seed: number;
  words: string;
  /** First name the visitor signed with, if they gave one */
  name?: string;
  /** ISO date, e.g. "2026-11-20" */
  takenAt: string;
}

/** What the memory page sends when someone pins a print. The photo is a JPEG data URL. */
export type NewMemory = Omit<WallMemory, "id">;

export interface ApiResult {
  ok: boolean;
  error?: string;
}
