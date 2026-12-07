import { describe, expect, it } from "vitest";
import { cleanStory, storyParagraphs } from "@/lib/story";

describe("cleanStory", () => {
  it("keeps the blocks and styles the site can show", () => {
    const story = cleanStory({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Title" }] },
        { type: "paragraph", content: [{ type: "text", text: "bold", marks: [{ type: "bold" }] }] },
        { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] }] },
      ],
    });
    expect(storyParagraphs(story!)).toEqual(["Title", "bold", "one"]);
  });

  it("drops unsafe links but keeps the words", () => {
    const story = cleanStory({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "bad", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] },
            { type: "text", text: "proto", marks: [{ type: "link", attrs: { href: "//evil.example" } }] },
            { type: "text", text: "good", marks: [{ type: "link", attrs: { href: "https://example.com" } }] },
          ],
        },
      ],
    });
    const inline = (story!.content[0] as { content: { text: string; marks?: unknown[] }[] }).content;
    expect(inline.map((n) => [n.text, n.marks?.length ?? 0])).toEqual([
      ["bad", 0],
      ["proto", 0],
      ["good", 1],
    ]);
  });

  it("throws away node types and attributes it doesn't know", () => {
    const story = cleanStory({ type: "doc", content: [{ type: "image", attrs: { src: "x" } }, { type: "heading", attrs: { level: 1, onclick: "x" }, content: [] }] });
    expect(story).toEqual({ type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [] }] });
  });

  it("refuses things that aren't stories", () => {
    expect(cleanStory(null)).toBeNull();
    expect(cleanStory({ type: "paragraph" })).toBeNull();
    expect(cleanStory("doc")).toBeNull();
  });
});
