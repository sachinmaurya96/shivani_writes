import type { GalleryItem, PromptPost } from "./types";

/**
 * How many tiles go in each row of a prompt's gallery: up to `perRow`, and never
 * one left alone at the end when that can be helped. With three to a row, six
 * pictures are 3 + 3, five are 3 + 2, four are 2 + 2, seven are 3 + 2 + 2, and
 * two sit side by side.
 */
export function galleryRows(count: number, perRow = 3): number[] {
  if (count <= 0) return [];
  if (count <= perRow) return [count];
  if (perRow === 3 && count === 4) return [2, 2];
  const rows: number[] = Array(Math.floor(count / perRow)).fill(perRow);
  const rest = count % perRow;
  if (rest === 0) return rows;
  if (rest === 1 && perRow === 3) {
    rows.pop();
    return [...rows, 2, 2];
  }
  return [...rows, rest];
}

/** The gallery is a 6-column grid: each tile's span on wide screens (rows of three) and on phones (rows of two). */
export function gallerySpans(count: number) {
  const spans = (rows: number[]) => rows.flatMap((size) => Array<number>(size).fill(6 / size));
  const wide = spans(galleryRows(count, 3));
  const narrow = spans(galleryRows(count, 2));
  return wide.map((span, i) => ({ span, spanSm: narrow[i] }));
}

/**
 * The shape every tile shares: the middle of the pictures' own shapes, kept
 * between a tall phone screen and a wide one, so tiles crop as little as they can.
 */
export function tileAspect(items: Pick<GalleryItem, "width" | "height">[]) {
  const ratios = items.map((i) => i.width / i.height).filter((r) => Number.isFinite(r) && r > 0).sort((a, b) => a - b);
  if (!ratios.length) return 1;
  const middle = ratios[Math.floor((ratios.length - 1) / 2)];
  return Math.round(Math.min(16 / 9, Math.max(9 / 16, middle)) * 1000) / 1000;
}

/** The still picture that stands for an item: the picture itself, or a video's cover. */
export const stillOf = (item: GalleryItem) => (item.type === "video" ? item.poster : item.src);

/** A post's cover: its first picture (or the first video's cover). */
export const promptCover = (post: Pick<PromptPost, "gallery">) => post.gallery[0];

/** The intro's paragraphs, split at blank lines. */
export const paragraphsOf = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

/** "3 pictures and 2 videos" */
export function galleryCount(items: GalleryItem[]) {
  const videos = items.filter((i) => i.type === "video").length;
  const pictures = items.length - videos;
  const say = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return [pictures && say(pictures, "picture"), videos && say(videos, "video")].filter(Boolean).join(" and ");
}
