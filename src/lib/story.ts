import type { StoryBlock, StoryDoc, StoryInline, StoryListItem, StoryMark } from "./types";

/**
 * The story is written in the dashboard's editor and saved as a small tree of
 * blocks. Whatever arrives is rebuilt from scratch here, keeping only the
 * kinds of block and styling the site knows how to show.
 */

const MAX_TEXT = 60000;
/** Lists inside quotes inside lists go no deeper than this. */
const MAX_DEPTH = 4;
const SAFE_LINK = /^(https?:\/\/|mailto:|\/(?!\/))/i;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const list = (value: unknown) => (Array.isArray(value) ? value : []);

function cleanMarks(marks: unknown): StoryMark[] {
  const out: StoryMark[] = [];
  for (const mark of list(marks)) {
    if (!isObject(mark)) continue;
    if (mark.type === "bold" || mark.type === "italic") out.push({ type: mark.type });
    if (mark.type === "link" && isObject(mark.attrs)) {
      const href = typeof mark.attrs.href === "string" ? mark.attrs.href.trim().slice(0, 2000) : "";
      if (SAFE_LINK.test(href)) out.push({ type: "link", attrs: { href } });
    }
  }
  return out;
}

function cleanInline(nodes: unknown, budget: { left: number }): StoryInline[] {
  const out: StoryInline[] = [];
  for (const node of list(nodes)) {
    if (!isObject(node) || budget.left <= 0) continue;
    if (node.type === "hardBreak") out.push({ type: "hardBreak" });
    if (node.type === "text" && typeof node.text === "string" && node.text) {
      const text = node.text.slice(0, budget.left);
      budget.left -= text.length;
      const marks = cleanMarks(node.marks);
      out.push(marks.length ? { type: "text", text, marks } : { type: "text", text });
    }
  }
  return out;
}

function cleanItems(nodes: unknown, depth: number, budget: { left: number }): StoryListItem[] {
  return list(nodes)
    .filter((node) => isObject(node) && node.type === "listItem")
    .map((node) => ({ type: "listItem" as const, content: cleanBlocks((node as Record<string, unknown>).content, depth + 1, budget) }))
    .filter((item) => item.content.length > 0);
}

function cleanBlocks(nodes: unknown, depth: number, budget: { left: number }): StoryBlock[] {
  if (depth > MAX_DEPTH) return [];
  const out: StoryBlock[] = [];
  for (const node of list(nodes)) {
    if (!isObject(node)) continue;
    const attrs = isObject(node.attrs) ? node.attrs : {};
    switch (node.type) {
      case "paragraph":
        out.push({ type: "paragraph", content: cleanInline(node.content, budget) });
        break;
      case "heading":
        out.push({ type: "heading", attrs: { level: attrs.level === 3 ? 3 : 2 }, content: cleanInline(node.content, budget) });
        break;
      case "blockquote": {
        const content = cleanBlocks(node.content, depth + 1, budget);
        if (content.length) out.push({ type: "blockquote", content });
        break;
      }
      case "bulletList":
      case "orderedList": {
        const content = cleanItems(node.content, depth, budget);
        if (!content.length) break;
        const start = typeof attrs.start === "number" && attrs.start > 1 ? Math.floor(attrs.start) : 0;
        if (node.type === "orderedList") out.push(start ? { type: "orderedList", attrs: { start }, content } : { type: "orderedList", content });
        else out.push({ type: "bulletList", content });
        break;
      }
      case "horizontalRule":
        out.push({ type: "horizontalRule" });
        break;
    }
  }
  return out;
}

/** Rebuilds a story from whatever arrived, or null if it isn't one. */
export function cleanStory(input: unknown): StoryDoc | null {
  if (!isObject(input) || input.type !== "doc") return null;
  return { type: "doc", content: cleanBlocks(input.content, 0, { left: MAX_TEXT }) };
}

/** Plain paragraphs become a story, for projects written before the editor. */
export function storyFromParagraphs(paragraphs: string[]): StoryDoc {
  return { type: "doc", content: paragraphs.map((text) => ({ type: "paragraph", content: text ? [{ type: "text", text }] : [] })) };
}

const inlineText = (nodes: StoryInline[] = []) =>
  nodes
    .map((node) => (node.type === "text" ? node.text : " "))
    .join("")
    .replace(/\s+/g, " ")
    .trim();

/** The story as plain text, one entry per paragraph, title or list item. */
export function storyParagraphs(doc: StoryDoc): string[] {
  const out: string[] = [];
  const walk = (blocks: StoryBlock[]) => {
    for (const block of blocks) {
      if (block.type === "paragraph" || block.type === "heading") out.push(inlineText(block.content));
      else if (block.type === "blockquote") walk(block.content);
      else if (block.type === "bulletList" || block.type === "orderedList") block.content.forEach((item) => walk(item.content));
    }
  };
  walk(doc.content);
  return out.filter(Boolean);
}
