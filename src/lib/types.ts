/**
 * A screenshot or a short screen recording of a project. Uploads carry their
 * Cloudinary public ids; pictures that ship with the site (public/projects/) don't.
 */
export type ProjectMedia =
  | { type: "image"; src: string; alt: string; width: number; height: number; publicId?: string }
  | { type: "video"; src: string; poster: string; alt: string; width: number; height: number; publicId?: string; posterPublicId?: string };

/** The largest files the dashboard can upload, in bytes (from the Cloudinary account). */
export interface UploadLimits {
  image: number;
  video: number;
  /** A relaxation track */
  audio: number;
  /** A ZIP download on a project */
  attachment: number;
}

/** A ZIP file offered for download on a project page. */
export interface ProjectAttachment {
  /** The saved attachment's id (absent until the project is saved) */
  id?: string;
  /** The Cloudinary public id, ending in .zip */
  publicId: string;
  src: string;
  /** What the download link says, e.g. "Skill package" */
  label: string;
  /** The name the file is saved as, ending in .zip */
  filename: string;
  bytes: number;
}

/** Inline styling inside the story: bold, italic and links. */
export type StoryMark = { type: "bold" } | { type: "italic" } | { type: "link"; attrs: { href: string } };
export type StoryInline = { type: "text"; text: string; marks?: StoryMark[] } | { type: "hardBreak" };
export type StoryListItem = { type: "listItem"; content: StoryBlock[] };
/** One block of the story. Titles are level 2, subtitles level 3 (the project's name is the page's level 1). */
export type StoryBlock =
  | { type: "paragraph"; content?: StoryInline[] }
  | { type: "heading"; attrs: { level: 2 | 3 }; content?: StoryInline[] }
  | { type: "blockquote"; content: StoryBlock[] }
  | { type: "bulletList"; content: StoryListItem[] }
  | { type: "orderedList"; attrs?: { start: number }; content: StoryListItem[] }
  | { type: "horizontalRule" };
/** The story as the dashboard's editor writes it. */
export type StoryDoc = { type: "doc"; content: StoryBlock[] };

/** A project made with AI, as the dashboard saves it. */
export interface Project {
  slug: string;
  title: string;
  /** One or two sentences, for cards, search results and link previews */
  summary: string;
  /** The write-up as plain paragraphs, for search results and previews (made from `story` when there is one) */
  description: string[];
  /** The write-up with titles, lists and quotes, from the dashboard's editor */
  story?: StoryDoc;
  /** How to use the project's skill file, with examples, shown under its downloads */
  guide?: StoryDoc;
  media: ProjectMedia;
  /** Where people can try it. Paths like "/memory" stay on this site */
  demoUrl?: string;
  /** Where the code lives */
  githubUrl?: string;
  tags: string[];
  /** ISO date, e.g. "2026-11-20" */
  date: string;
  /** Pinned under "My latest work" on the home page */
  featured?: boolean;
  /** The prompt or skill that built it, shown with a copy button (optional) */
  prompt?: string;
  /** Saved in the dashboard but not on the site yet */
  draft?: boolean;
  /** When it was last edited (from the database), for the sitemap and search engines */
  updatedAt?: string;
  /** ZIP files to download (project files, skill packages) */
  attachments?: ProjectAttachment[];
}

/**
 * One picture or video a prompt made, in the prompt post's gallery. Always an
 * upload. `focus` is the point (percent from the left and top) that stays in
 * view when the gallery crops it into a tile.
 */
export type GalleryItem =
  | { type: "image"; src: string; publicId: string; alt: string; width: number; height: number; focus: { x: number; y: number } }
  | {
      type: "video";
      src: string;
      publicId: string;
      /** A still from the video, shown in the tile and before it plays */
      poster: string;
      posterPublicId: string;
      alt: string;
      width: number;
      height: number;
      focus: { x: number; y: number };
    };

/** An AI prompt shared with what it made: /prompts/<slug>. */
export interface PromptPost {
  slug: string;
  title: string;
  /** Under the title, and in search results and link previews */
  subtitle: string;
  /** A few plain paragraphs before the gallery (blank lines between them) */
  intro: string;
  /** What the prompt made, in order; the first is the cover */
  gallery: GalleryItem[];
  /** The full prompt, shown with a copy button */
  prompt: string;
  /** The rest of the write-up, from the dashboard's editor */
  body?: StoryDoc;
  /** The tools and ideas, e.g. "midjourney", "sora" */
  tags: string[];
  /** ISO date, e.g. "2026-12-15" */
  date: string;
  /** Saved in the dashboard but not on the site yet */
  draft?: boolean;
  /** When it was last edited (from the database) */
  updatedAt?: string;
}

/** The flower frame around a memory print. */
export type MemoryFrame = "sakura" | "wisteria" | "maple" | "snow";

/** A print someone pinned to the wall on the memory page, once it's approved. */
export interface WallMemory {
  id: string;
  /** Signed address of the square photo */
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

/** One page of the memory wall, newest first. */
export interface WallPage {
  memories: WallMemory[];
  /** Pass back to get the next page; null when there are no more */
  nextCursor: string | null;
}

export interface ApiResult {
  ok: boolean;
  error?: string;
}
