import { describe, expect, it } from "vitest";
import { checkDraft, draftFrom, isCalendarDate, isMediaUrl, readDraft, type ProjectDraft } from "@/lib/project-draft";
import { storyFromParagraphs } from "@/lib/story";

const draft = (over: Partial<ProjectDraft> = {}): ProjectDraft => ({
  ...draftFrom(),
  title: "A koi pond",
  slug: "koi-pond",
  summary: "Koi glide over to see what fell in.",
  story: storyFromParagraphs(["It started with a painting."]),
  media: { type: "image", src: "https://res.cloudinary.com/demo/image/upload/v1/shivani-garden/projects/abc.webp", publicId: "shivani-garden/projects/abc", alt: "Koi", width: 1200, height: 800 },
  date: "2026-11-20",
  ...over,
});

describe("checkDraft", () => {
  it("passes a complete project and keeps its upload id", () => {
    const { project, errors } = checkDraft(draft(), []);
    expect(errors).toBeNull();
    expect(project?.media.publicId).toBe("shivani-garden/projects/abc");
    expect(project?.description).toEqual(["It started with a painting."]);
  });

  it("refuses a link another project uses, and badly formed ones", () => {
    expect(checkDraft(draft(), ["koi-pond"]).errors?.slug).toMatch(/Another project/);
    expect(checkDraft(draft({ slug: "Koi Pond" }), []).errors?.slug).toBeTruthy();
    expect(checkDraft(draft({ slug: "koi--pond" }), []).errors?.slug).toBeTruthy();
  });

  it("checks lengths, dates and addresses", () => {
    expect(checkDraft(draft({ title: "" }), []).errors?.title).toBeTruthy();
    expect(checkDraft(draft({ title: "x".repeat(91) }), []).errors?.title).toBeTruthy();
    expect(checkDraft(draft({ summary: "x".repeat(241) }), []).errors?.summary).toBeTruthy();
    expect(checkDraft(draft({ date: "2026-02-31" }), []).errors?.date).toBeTruthy();
    expect(checkDraft(draft({ demoUrl: "javascript:alert(1)" }), []).errors?.demoUrl).toBeTruthy();
    expect(checkDraft(draft({ demoUrl: "/memory" }), []).errors?.demoUrl).toBeUndefined();
    expect(checkDraft(draft({ githubUrl: "/code" }), []).errors?.githubUrl).toBeTruthy();
    expect(checkDraft(draft({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }), []).errors?.tags).toBeTruthy();
    expect(checkDraft(draft({ prompt: "x".repeat(8001) }), []).errors?.prompt).toBeTruthy();
  });

  it("needs a story, media from Cloudinary or the site, alt text, and a cover for videos", () => {
    expect(checkDraft(draft({ story: null }), []).errors?.story).toBeTruthy();
    expect(checkDraft(draft({ media: null }), []).errors?.media).toBeTruthy();
    expect(checkDraft(draft({ media: { type: "image", src: "https://evil.example/x.png", alt: "x", width: 1, height: 1 } }), []).errors?.media).toBeTruthy();
    expect(checkDraft(draft({ media: { type: "image", src: "/projects/koi-pond.webp", alt: "", width: 1, height: 1 } }), []).errors?.alt).toBeTruthy();
    const video = { type: "video" as const, src: "https://res.cloudinary.com/demo/video/upload/v1/a.mp4", poster: "", alt: "x", width: 1, height: 1 };
    expect(checkDraft(draft({ media: video }), []).errors?.poster).toBeTruthy();
  });
});

describe("readDraft", () => {
  it("keeps only well-formed upload ids", () => {
    const read = readDraft({ media: { type: "image", src: "x", alt: "a", width: 1, height: 1, publicId: "../../etc passwd" } });
    expect(read.media?.publicId).toBeUndefined();
    const ok = readDraft({ media: { type: "video", src: "x", poster: "y", alt: "a", width: 1, height: 1, publicId: "shivani-garden/projects/a1", posterPublicId: "shivani-garden/projects/b2" } });
    expect(ok.media).toMatchObject({ publicId: "shivani-garden/projects/a1", posterPublicId: "shivani-garden/projects/b2" });
  });
  it("ignores fields of the wrong type", () => {
    const read = readDraft({ title: 5, tags: ["a", 3, null], featured: "yes", draft: 1, media: "nope" });
    expect(read).toMatchObject({ title: "", tags: ["a"], featured: false, draft: false, media: null });
  });
});

describe("helpers", () => {
  it("knows real calendar days", () => {
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-29")).toBe(false);
    expect(isCalendarDate("2026-13-01")).toBe(false);
    expect(isCalendarDate("2026-1-1")).toBe(false);
  });
  it("only shows media from Cloudinary or the site itself", () => {
    expect(isMediaUrl("/projects/koi.webp")).toBe(true);
    expect(isMediaUrl("https://res.cloudinary.com/x/image/upload/a.jpg")).toBe(true);
    expect(isMediaUrl("//evil.example/a.jpg")).toBe(false);
    expect(isMediaUrl("http://res.cloudinary.com/x/a.jpg")).toBe(false);
    expect(isMediaUrl("https://res.cloudinary.com.evil.example/a.jpg")).toBe(false);
  });
});
