import { isCalendarDate, isMediaUrl } from "./project-draft";
import { cleanStory, storyParagraphs } from "./story";
import type { GalleryItem, PromptPost, StoryDoc } from "./types";

/**
 * The prompt editor's form, and the rules a prompt post has to pass before it's
 * saved. The browser checks them as you type; the server checks them again.
 */
export interface PromptDraft {
  title: string;
  slug: string;
  subtitle: string;
  intro: string;
  gallery: GalleryItem[];
  prompt: string;
  /** From the story editor: the rest of the write-up, optional */
  body: StoryDoc | null;
  tags: string[];
  /** "YYYY-MM-DD" */
  date: string;
  draft: boolean;
}

export type PromptField = Exclude<keyof PromptDraft, "draft">;
export type PromptErrors = Partial<Record<PromptField, string>>;

export const PROMPT_LIMITS = { title: 90, subtitle: 200, intro: 1200, prompt: 12000, gallery: 24, alt: 300, tags: 10, tag: 32 };
/** What reads best in search results and link previews */
export const PROMPT_SEO = { title: 60, subtitleMin: 70, subtitleMax: 160 };

export function promptDraftFrom(post?: PromptPost): PromptDraft {
  return {
    title: post?.title ?? "",
    slug: post?.slug ?? "",
    subtitle: post?.subtitle ?? "",
    intro: post?.intro ?? "",
    gallery: post?.gallery ?? [],
    prompt: post?.prompt ?? "",
    body: post?.body ?? null,
    tags: post?.tags ?? [],
    date: post?.date ?? "",
    draft: post?.draft ?? false,
  };
}

const str = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const size = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0);
const uploadId = (value: unknown) => (typeof value === "string" && /^[a-z0-9/_.-]{1,255}$/i.test(value) && !value.includes("..") ? value : "");
const percent = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : 50);

/** Rebuilds a draft from whatever arrived over the network, keeping only the right types. */
export function readPromptDraft(input: unknown): PromptDraft {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const gallery = (Array.isArray(o.gallery) ? o.gallery : []).slice(0, 60).flatMap((g): GalleryItem[] => {
    const x = (g && typeof g === "object" ? g : {}) as Record<string, unknown>;
    const f = (x.focus && typeof x.focus === "object" ? x.focus : {}) as Record<string, unknown>;
    const base = { src: str(x.src, 2000), publicId: uploadId(x.publicId), alt: str(x.alt, 1000), width: size(x.width), height: size(x.height), focus: { x: percent(f.x), y: percent(f.y) } };
    if (x.type === "image") return [{ type: "image", ...base }];
    if (x.type === "video") return [{ type: "video", ...base, poster: str(x.poster, 2000), posterPublicId: uploadId(x.posterPublicId) }];
    return [];
  });
  return {
    title: str(o.title, 500),
    slug: str(o.slug, 200),
    subtitle: str(o.subtitle, 1000),
    intro: str(o.intro, 5000),
    gallery,
    prompt: str(o.prompt, 30000),
    body: cleanStory(o.body),
    tags: Array.isArray(o.tags) ? o.tags.filter((t): t is string => typeof t === "string").slice(0, 40) : [],
    date: str(o.date, 10),
    draft: o.draft === true,
  };
}

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();
/** Keeps paragraph breaks (blank lines), tidies everything else. */
const tidyParagraphs = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map(tidy)
    .filter(Boolean)
    .join("\n\n");

/** Why a gallery item can't be saved yet, or "" when it's fine. */
export function galleryProblem(item: GalleryItem) {
  if (!item.publicId || !isMediaUrl(item.src) || !item.src.startsWith("https://") || !(item.width > 0 && item.height > 0)) return "upload";
  if (item.type === "video" && !(item.posterPublicId && isMediaUrl(item.poster))) return "cover";
  if (!tidy(item.alt)) return "describe";
  if (tidy(item.alt).length > PROMPT_LIMITS.alt) return "long";
  return "";
}

type Checked = { post: PromptPost; errors: null } | { post: null; errors: PromptErrors };

/** `taken` holds the links other prompt posts already use. */
export function checkPromptDraft(draft: PromptDraft, taken: string[]): Checked {
  const errors: PromptErrors = {};

  const title = tidy(draft.title);
  if (!title) errors.title = "Give the prompt a title.";
  else if (title.length > PROMPT_LIMITS.title) errors.title = `Keep the title under ${PROMPT_LIMITS.title} characters.`;

  const slug = draft.slug.trim();
  if (!slug) errors.slug = "The link needs at least one letter or number.";
  else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.slug = "Use lowercase letters, numbers and single dashes.";
  else if (taken.includes(slug)) errors.slug = "Another prompt already uses this link.";

  const subtitle = tidy(draft.subtitle);
  if (!subtitle) errors.subtitle = "Add a line under the title: what the prompt makes.";
  else if (subtitle.length > PROMPT_LIMITS.subtitle) errors.subtitle = `Keep it under ${PROMPT_LIMITS.subtitle} characters.`;

  const intro = tidyParagraphs(draft.intro);
  if (!intro) errors.intro = "Write a short intro, even a sentence or two.";
  else if (intro.length > PROMPT_LIMITS.intro) errors.intro = `Keep the intro under ${PROMPT_LIMITS.intro} characters; the rest can go in the write-up below.`;

  const gallery = draft.gallery.map((g) => ({ ...g, alt: tidy(g.alt), focus: { x: percent(g.focus?.x), y: percent(g.focus?.y) } }));
  const problems = gallery.map(galleryProblem);
  if (!gallery.length) errors.gallery = "Add at least one picture or video the prompt made.";
  else if (gallery.length > PROMPT_LIMITS.gallery) errors.gallery = `Use up to ${PROMPT_LIMITS.gallery} pictures and videos.`;
  else if (problems.includes("upload")) errors.gallery = "One of the files didn't come through properly. Remove it and upload it again.";
  else if (problems.includes("cover")) errors.gallery = "Each video needs a cover picture: open it and choose one.";
  else if (problems.includes("describe")) errors.gallery = "Describe each picture and video (open one to write it), for screen readers and search engines.";
  else if (problems.includes("long")) errors.gallery = `Keep each description under ${PROMPT_LIMITS.alt} characters.`;
  else if (new Set(gallery.map((g) => g.publicId)).size !== gallery.length) errors.gallery = "The same file is in the gallery twice.";

  const prompt = draft.prompt.replace(/\r\n?/g, "\n").trim();
  if (!prompt) errors.prompt = "Paste the full prompt: it's what people come for.";
  else if (prompt.length > PROMPT_LIMITS.prompt) errors.prompt = `Keep the prompt under ${PROMPT_LIMITS.prompt} characters.`;

  // an empty write-up is no write-up
  const cleanBody = draft.body ? cleanStory(draft.body) : null;
  const body = cleanBody && storyParagraphs(cleanBody).length ? cleanBody : null;

  const tags = [...new Set(draft.tags.map(tidy).filter(Boolean))];
  if (tags.length > PROMPT_LIMITS.tags) errors.tags = `Use up to ${PROMPT_LIMITS.tags} tags.`;
  else if (tags.some((t) => t.length > PROMPT_LIMITS.tag)) errors.tags = `Keep each tag under ${PROMPT_LIMITS.tag} characters.`;

  if (!isCalendarDate(draft.date)) errors.date = "Pick the date it was made.";

  if (Object.keys(errors).length) return { post: null, errors };
  return {
    errors: null,
    post: {
      slug,
      title,
      subtitle,
      intro,
      gallery,
      prompt,
      ...(body && { body }),
      tags,
      date: draft.date,
      ...(draft.draft && { draft: true }),
    },
  };
}

/** A prompt post as the save_prompt database function expects it. */
export function toPromptRecord(post: PromptPost) {
  return {
    slug: post.slug,
    title: post.title,
    subtitle: post.subtitle,
    intro: post.intro,
    prompt: post.prompt,
    body: post.body ?? null,
    tags: post.tags,
    made_on: post.date,
    status: post.draft ? "draft" : "published",
    media: post.gallery.map((g) => ({
      media_type: g.type,
      src: g.src,
      public_id: g.publicId,
      alt: g.alt,
      width: g.width,
      height: g.height,
      poster_src: g.type === "video" ? g.poster : null,
      poster_public_id: g.type === "video" ? g.posterPublicId : null,
      focus_x: g.focus.x,
      focus_y: g.focus.y,
    })),
  };
}

/** What search results show: "(AI Prompt)" added when the title doesn't say prompt, and the site's name only while it all fits. */
export function promptSearchTitle(title: string, siteName: string) {
  const full = !/prompt/i.test(title) && title.length <= 48 ? `${title} (AI Prompt)` : title;
  return { title: full, bare: `${full} · ${siteName}`.length > 65 };
}

/** The subtitle, plus what the page gives while it still fits a search result. */
export function promptSearchDescription(subtitle: string) {
  const text = subtitle.trim();
  for (const extra of ["Copy the full prompt.", "Free to copy."]) {
    if (`${text} ${extra}`.length <= PROMPT_SEO.subtitleMax) return `${text} ${extra}`;
  }
  return text;
}
