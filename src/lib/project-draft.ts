import { cleanStory, storyFromParagraphs, storyParagraphs } from "./story";
import type { Project, ProjectAttachment, ProjectMedia, StoryDoc } from "./types";

/**
 * The project editor's form, and the rules a project has to pass before it's
 * saved. The browser checks them as you type; the server checks them again, so
 * nothing can skip them.
 */
export interface ProjectDraft {
  title: string;
  slug: string;
  summary: string;
  /** From the story editor: titles, paragraphs, lists and quotes */
  story: StoryDoc | null;
  media: ProjectMedia | null;
  demoUrl: string;
  githubUrl: string;
  tags: string[];
  /** "YYYY-MM-DD" */
  date: string;
  featured: boolean;
  draft: boolean;
  prompt: string;
  /** ZIP downloads, optional */
  attachments: ProjectAttachment[];
  /** How to use the skill file, from the same editor as the story; optional */
  guide: StoryDoc | null;
}

export type DraftField = Exclude<keyof ProjectDraft, "featured" | "draft"> | "alt" | "poster";
export type DraftErrors = Partial<Record<DraftField, string>>;

export const LIMITS = { title: 90, summary: 240, tags: 10, tag: 32, prompt: 8000, attachments: 10, attachmentLabel: 80, filename: 120 };
/** What reads best in search results and link previews */
export const SEO = { title: 60, summaryMin: 70, summaryMax: 160 };

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
export const VIDEO_TYPES = ["video/mp4", "video/webm"];
export const MEDIA_TYPES = [...IMAGE_TYPES, ...VIDEO_TYPES];
/** A video's cover is a still picture */
export const POSTER_TYPES = IMAGE_TYPES.filter((type) => type !== "image/gif");
/** What browsers call a ZIP; some say nothing, so the .zip name decides (the server then checks the bytes) */
export const ZIP_TYPES = ["application/zip", "application/x-zip-compressed", "application/x-zip", "multipart/x-zip"];
export const isZipFile = (name: string, type: string) => name.toLowerCase().endsWith(".zip") && (ZIP_TYPES.includes(type) || type === "" || type === "application/octet-stream");

const FILENAME = /^[A-Za-z0-9 ._()-]{1,116}\.zip$/;

/** "My Skill Pack (v2).ZIP" → "My Skill Pack (v2).zip": safe characters only, always ending in .zip */
export function zipFilename(name: string) {
  const base = name
    .replace(/\.zip$/i, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ._()-]+/g, "-")
    .replace(/^[-. ]+|[-. ]+$/g, "")
    .slice(0, 116);
  return `${base || "download"}.zip`;
}

/** "koi-pond_files.zip" → "Koi pond files", a starting label for the download link */
export function labelFromFilename(name: string) {
  const words = name.replace(/\.zip$/i, "").replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim();
  return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 80) || "Download";
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

export function draftFrom(project?: Project): ProjectDraft {
  return {
    title: project?.title ?? "",
    slug: project?.slug ?? "",
    summary: project?.summary ?? "",
    story: project ? (project.story ?? storyFromParagraphs(project.description)) : null,
    media: project?.media ?? null,
    demoUrl: project?.demoUrl ?? "",
    githubUrl: project?.githubUrl ?? "",
    tags: project?.tags ?? [],
    date: project?.date ?? "",
    featured: project?.featured ?? false,
    draft: project?.draft ?? false,
    prompt: project?.prompt ?? "",
    attachments: project?.attachments ?? [],
    guide: project?.guide ?? null,
  };
}

const str = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const size = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0);
const id = (value: unknown) => (typeof value === "string" && /^[a-z0-9/_.-]{1,255}$/i.test(value) && !value.includes("..") ? { publicId: value } : {});

/** Rebuilds a draft from whatever arrived over the network, keeping only the right types. */
export function readDraft(input: unknown): ProjectDraft {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const m = (o.media && typeof o.media === "object" ? o.media : {}) as Record<string, unknown>;
  const base = { src: str(m.src, 2000), alt: str(m.alt, 500), width: size(m.width), height: size(m.height), ...id(m.publicId) };
  const poster = id(m.posterPublicId);
  const media: ProjectMedia | null =
    m.type === "video"
      ? { type: "video", ...base, poster: str(m.poster, 2000), ...(poster.publicId && { posterPublicId: poster.publicId }) }
      : m.type === "image"
        ? { type: "image", ...base }
        : null;
  return {
    title: str(o.title, 500),
    slug: str(o.slug, 200),
    summary: str(o.summary, 2000),
    story: cleanStory(o.story),
    media,
    demoUrl: str(o.demoUrl, 2000),
    githubUrl: str(o.githubUrl, 2000),
    tags: Array.isArray(o.tags) ? o.tags.filter((t): t is string => typeof t === "string").slice(0, 40) : [],
    date: str(o.date, 10),
    featured: o.featured === true,
    draft: o.draft === true,
    prompt: str(o.prompt, 20000),
    attachments: (Array.isArray(o.attachments) ? o.attachments : []).slice(0, 40).flatMap((a): ProjectAttachment[] => {
      const x = (a && typeof a === "object" ? a : {}) as Record<string, unknown>;
      const publicId = id(x.publicId).publicId;
      return publicId ? [{ publicId, src: str(x.src, 2000), label: str(x.label, 500), filename: str(x.filename, 500), bytes: size(x.bytes) }] : [];
    }),
    guide: cleanStory(o.guide),
  };
}

const isWebUrl = (url: string) => {
  try {
    return ["https:", "http:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
};
const isPath = (url: string) => url.startsWith("/") && !url.startsWith("//");

/** Project media is either uploaded to Cloudinary or ships with the site in public/. The server checks uploads properly. */
export function isMediaUrl(url: string) {
  if (isPath(url)) return true;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

/** "2026-11-20" and a day that exists (Date.parse would turn 31 February into 3 March). */
export function isCalendarDate(text: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year >= 1970 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

type Checked = { project: Project; errors: null } | { project: null; errors: DraftErrors };

/** `taken` holds the links other projects already use. */
export function checkDraft(draft: ProjectDraft, taken: string[]): Checked {
  const errors: DraftErrors = {};

  const title = tidy(draft.title);
  if (!title) errors.title = "Give your project a title.";
  else if (title.length > LIMITS.title) errors.title = `Keep the title under ${LIMITS.title} characters.`;

  const slug = draft.slug.trim();
  if (!slug) errors.slug = "The link needs at least one letter or number.";
  else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.slug = "Use lowercase letters, numbers and single dashes.";
  else if (taken.includes(slug)) errors.slug = "Another project already uses this link.";

  const summary = tidy(draft.summary);
  if (!summary) errors.summary = "Write a sentence or two about it.";
  else if (summary.length > LIMITS.summary) errors.summary = `Keep it under ${LIMITS.summary} characters.`;

  const story = draft.story ? cleanStory(draft.story) : null;
  const description = story ? storyParagraphs(story) : [];
  if (!description.length) errors.story = "Tell the story of the project, even in a single paragraph.";

  let media: ProjectMedia | null = null;
  const m = draft.media;
  if (!m?.src) errors.media = "Add a picture or a short video.";
  else if (!isMediaUrl(m.src) || !(m.width > 0 && m.height > 0)) errors.media = "That file didn't come through properly. Upload it again.";
  else {
    const alt = tidy(m.alt);
    if (!alt) errors.alt = "Describe what it shows, for screen readers and search engines.";
    if (m.type === "video" && !(m.poster && isMediaUrl(m.poster))) errors.poster = "Add a cover image for the video.";
    media = m.type === "video" ? { ...m, alt } : { type: "image", src: m.src, alt, width: m.width, height: m.height, ...(m.publicId && { publicId: m.publicId }) };
  }

  const demoUrl = draft.demoUrl.trim();
  if (demoUrl && !isWebUrl(demoUrl) && !isPath(demoUrl)) errors.demoUrl = "Use a full address starting with https://, or a page here like /memory.";

  const githubUrl = draft.githubUrl.trim();
  if (githubUrl && !isWebUrl(githubUrl)) errors.githubUrl = "Use the full address, starting with https://";

  const tags = [...new Set(draft.tags.map(tidy).filter(Boolean))];
  if (tags.length > LIMITS.tags) errors.tags = `Use up to ${LIMITS.tags} tags.`;
  else if (tags.some((t) => t.length > LIMITS.tag)) errors.tags = `Keep each tag under ${LIMITS.tag} characters.`;

  if (!isCalendarDate(draft.date)) errors.date = "Pick the date it was made.";

  const prompt = draft.prompt.trim();
  if (prompt.length > LIMITS.prompt) errors.prompt = `Keep the prompt under ${LIMITS.prompt} characters.`;

  const attachments = draft.attachments.map((a) => ({ ...a, label: tidy(a.label), filename: a.filename.trim() }));
  if (attachments.length > LIMITS.attachments) errors.attachments = `Attach up to ${LIMITS.attachments} ZIP files.`;
  else if (attachments.some((a) => !a.label)) errors.attachments = "Give each download a name for its link.";
  else if (attachments.some((a) => a.label.length > LIMITS.attachmentLabel)) errors.attachments = `Keep each download's name under ${LIMITS.attachmentLabel} characters.`;
  else if (attachments.some((a) => !FILENAME.test(a.filename))) errors.attachments = "Filenames end in .zip and use letters, numbers, spaces, dots, dashes and brackets.";
  else if (new Set(attachments.map((a) => a.publicId)).size !== attachments.length) errors.attachments = "The same file is attached twice.";

  // an empty guide is no guide
  const cleanGuide = draft.guide ? cleanStory(draft.guide) : null;
  const guide = cleanGuide && storyParagraphs(cleanGuide).length ? cleanGuide : null;

  if (Object.keys(errors).length || !media) return { project: null, errors };
  return {
    errors: null,
    project: {
      slug,
      title,
      summary,
      description,
      ...(story && { story }),
      media,
      ...(demoUrl && { demoUrl }),
      ...(githubUrl && { githubUrl }),
      tags,
      date: draft.date,
      ...(draft.featured && { featured: true }),
      ...(draft.draft && { draft: true }),
      ...(prompt && { prompt }),
      attachments,
      ...(guide && { guide }),
    },
  };
}
