import { describe, expect, it } from "vitest";
import { galleryCount, galleryRows, gallerySpans, paragraphsOf, tileAspect } from "@/lib/gallery";
import { checkPromptDraft, promptDraftFrom, promptSearchDescription, promptSearchTitle, readPromptDraft, toPromptRecord, type PromptDraft } from "@/lib/prompt-draft";
import { storyFromParagraphs } from "@/lib/story";
import type { GalleryItem } from "@/lib/types";

const picture = (n: number, over: Partial<GalleryItem> = {}): GalleryItem =>
  ({
    type: "image",
    src: `https://res.cloudinary.com/demo/image/upload/v1/shivani-garden/projects/p${n}.webp`,
    publicId: `shivani-garden/projects/p${n}`,
    alt: `Glowing koi number ${n}`,
    width: 1200,
    height: 800,
    focus: { x: 50, y: 50 },
    ...over,
  }) as GalleryItem;

const video = (over: Partial<GalleryItem> = {}): GalleryItem =>
  ({
    type: "video",
    src: "https://res.cloudinary.com/demo/video/upload/v1/shivani-garden/projects/v1.mp4",
    publicId: "shivani-garden/projects/v1",
    poster: "https://res.cloudinary.com/demo/image/upload/v1/shivani-garden/projects/c1.webp",
    posterPublicId: "shivani-garden/projects/c1",
    alt: "Koi circling a lantern",
    width: 1080,
    height: 1920,
    focus: { x: 50, y: 50 },
    ...over,
  }) as GalleryItem;

const draft = (over: Partial<PromptDraft> = {}): PromptDraft => ({
  ...promptDraftFrom(),
  title: "Neon koi pond",
  slug: "neon-koi-pond",
  subtitle: "A Midjourney prompt for glowing koi circling lanterns on a black pond.",
  intro: "I wanted a pond that felt like a city at night.",
  gallery: [picture(1), picture(2)],
  prompt: "koi pond at midnight, neon pink and teal --ar 3:2",
  date: "2026-12-15",
  ...over,
});

describe("the gallery layout", () => {
  it("puts tiles in rows of three without leaving one alone", () => {
    expect(galleryRows(1)).toEqual([1]);
    expect(galleryRows(2)).toEqual([2]);
    expect(galleryRows(3)).toEqual([3]);
    expect(galleryRows(4)).toEqual([2, 2]);
    expect(galleryRows(5)).toEqual([3, 2]);
    expect(galleryRows(6)).toEqual([3, 3]);
    expect(galleryRows(7)).toEqual([3, 2, 2]);
    expect(galleryRows(9)).toEqual([3, 3, 3]);
    expect(galleryRows(10)).toEqual([3, 3, 2, 2]);
    for (let n = 1; n <= 24; n++) expect(galleryRows(n).reduce((a, b) => a + b, 0)).toBe(n);
  });

  it("uses rows of two on phones, and fills the 6-column grid in every row", () => {
    expect(galleryRows(5, 2)).toEqual([2, 2, 1]);
    expect(gallerySpans(6).map((s) => s.span)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(gallerySpans(2).map((s) => s.span)).toEqual([3, 3]);
    expect(gallerySpans(5).map((s) => s.span)).toEqual([2, 2, 2, 3, 3]);
    expect(gallerySpans(3).map((s) => s.spanSm)).toEqual([3, 3, 6]);
  });

  it("shapes tiles like the middle picture, within phone and wide-screen shapes", () => {
    expect(tileAspect([{ width: 1200, height: 800 }])).toBe(1.5);
    expect(tileAspect([{ width: 1080, height: 1920 }, { width: 1080, height: 1920 }, { width: 1920, height: 1080 }])).toBe(0.563);
    expect(tileAspect([{ width: 4000, height: 1000 }])).toBe(1.778);
    expect(tileAspect([])).toBe(1);
  });

  it("counts and splits what it shows", () => {
    expect(galleryCount([picture(1), picture(2), video()])).toBe("2 pictures and 1 video");
    expect(paragraphsOf("One.\n\n  Two\nlines.  \n\n\n")).toEqual(["One.", "Two lines."]);
  });
});

describe("checkPromptDraft", () => {
  it("passes a complete post and keeps the gallery's order and framing", () => {
    const { post, errors } = checkPromptDraft(draft({ gallery: [picture(1, { focus: { x: 20, y: 80 } }), video()] }), []);
    expect(errors).toBeNull();
    expect(post?.gallery.map((g) => g.publicId)).toEqual(["shivani-garden/projects/p1", "shivani-garden/projects/v1"]);
    expect(post?.gallery[0].focus).toEqual({ x: 20, y: 80 });
  });

  it("needs the title, subtitle, intro, prompt and date", () => {
    const { errors } = checkPromptDraft(draft({ title: "", subtitle: " ", intro: "", prompt: "  ", date: "2026-02-30" }), []);
    expect(Object.keys(errors ?? {}).sort()).toEqual(["date", "intro", "prompt", "subtitle", "title"]);
  });

  it("needs at least one picture, each described, each video with a cover", () => {
    expect(checkPromptDraft(draft({ gallery: [] }), []).errors?.gallery).toMatch(/at least one/);
    expect(checkPromptDraft(draft({ gallery: [picture(1, { alt: " " })] }), []).errors?.gallery).toMatch(/Describe each/);
    expect(checkPromptDraft(draft({ gallery: [video({ posterPublicId: "", poster: "" } as Partial<GalleryItem>)] }), []).errors?.gallery).toMatch(/cover/);
    expect(checkPromptDraft(draft({ gallery: [picture(1, { publicId: "" })] }), []).errors?.gallery).toMatch(/didn't come through/);
    expect(checkPromptDraft(draft({ gallery: [picture(1, { src: "https://example.com/x.webp" })] }), []).errors?.gallery).toMatch(/didn't come through/);
    expect(checkPromptDraft(draft({ gallery: [picture(1), picture(1)] }), []).errors?.gallery).toMatch(/twice/);
    expect(checkPromptDraft(draft({ gallery: Array.from({ length: 25 }, (_, i) => picture(i)) }), []).errors?.gallery).toMatch(/up to 24/);
  });

  it("refuses a link another prompt uses, and badly formed ones", () => {
    expect(checkPromptDraft(draft(), ["neon-koi-pond"]).errors?.slug).toMatch(/Another prompt/);
    expect(checkPromptDraft(draft({ slug: "Neon Koi" }), []).errors?.slug).toBeTruthy();
  });

  it("checks lengths", () => {
    expect(checkPromptDraft(draft({ title: "x".repeat(91) }), []).errors?.title).toBeTruthy();
    expect(checkPromptDraft(draft({ subtitle: "x".repeat(201) }), []).errors?.subtitle).toBeTruthy();
    expect(checkPromptDraft(draft({ prompt: "x".repeat(12001) }), []).errors?.prompt).toBeTruthy();
    expect(checkPromptDraft(draft({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }), []).errors?.tags).toBeTruthy();
  });

  it("keeps the intro's paragraphs and the prompt's line breaks, and drops an empty write-up", () => {
    const { post } = checkPromptDraft(draft({ intro: "First  part.\n\n\nSecond\npart.", prompt: "line one\r\nline two\n", body: storyFromParagraphs([""]) }), []);
    expect(post?.intro).toBe("First part.\n\nSecond part.");
    expect(post?.prompt).toBe("line one\nline two");
    expect(post?.body).toBeUndefined();
  });
});

describe("readPromptDraft", () => {
  it("keeps only well-formed gallery items, with framing inside the picture", () => {
    const read = readPromptDraft({
      title: "x",
      gallery: [{ ...picture(1), focus: { x: 140, y: -5 } }, { type: "audio", src: "x" }, { ...picture(2), publicId: "../escape" }, "junk"],
    });
    expect(read.gallery).toHaveLength(2);
    expect(read.gallery[0].focus).toEqual({ x: 100, y: 0 });
    expect(read.gallery[1].publicId).toBe("");
  });

  it("turns anything else into an empty draft", () => {
    expect(readPromptDraft(null)).toMatchObject({ title: "", gallery: [], tags: [], draft: false });
  });
});

describe("what gets saved and shown", () => {
  it("sends the gallery to save_prompt in order", () => {
    const { post } = checkPromptDraft(draft({ gallery: [picture(1), video()], draft: true }), []);
    const record = toPromptRecord(post!);
    expect(record.status).toBe("draft");
    expect(record.media.map((m) => [m.media_type, m.poster_public_id])).toEqual([
      ["image", null],
      ["video", "shivani-garden/projects/c1"],
    ]);
  });

  it("says it's a prompt in search results when the title doesn't", () => {
    expect(promptSearchTitle("Neon koi pond", "Shivani Maurya").title).toBe("Neon koi pond (AI Prompt)");
    expect(promptSearchTitle("A koi prompt", "Shivani Maurya").title).toBe("A koi prompt");
    expect(promptSearchDescription("Glowing koi.")).toBe("Glowing koi. Copy the full prompt.");
    expect(promptSearchDescription("x".repeat(150))).toBe("x".repeat(150));
  });
});
