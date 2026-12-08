import { describe, expect, it } from "vitest";
import { checkDraft, draftFrom, isZipFile, labelFromFilename, readDraft, zipFilename, type ProjectDraft } from "@/lib/project-draft";
import { storyFromParagraphs } from "@/lib/story";
import { checkTrack, isAudioFile, titleFromFilename } from "@/lib/track-draft";

const zip = (n: number, over = {}) => ({ publicId: `shivani-garden/attachments/file${n}.zip`, src: "https://res.cloudinary.com/x/raw/upload/v1/a.zip", label: `Files ${n}`, filename: `files-${n}.zip`, bytes: 1000, ...over });
const draft = (attachments: ProjectDraft["attachments"]): ProjectDraft => ({
  ...draftFrom(),
  title: "Koi",
  slug: "koi",
  summary: "Koi glide over to see what fell in.",
  story: storyFromParagraphs(["A painting that moves."]),
  media: { type: "image", src: "/projects/koi.webp", alt: "Koi", width: 10, height: 10 },
  date: "2026-12-01",
  attachments,
});

describe("a skill's guide on a project", () => {
  const guide = storyFromParagraphs(["Ask Claude for a glowing jellyfish."]);
  it("is optional, and an empty one is dropped", () => {
    expect(checkDraft(draft([zip(1)]), []).project?.guide).toBeUndefined();
    expect(checkDraft({ ...draft([zip(1)]), guide: { type: "doc", content: [{ type: "paragraph" }] } }, []).project?.guide).toBeUndefined();
  });
  it("is kept when written, and survives the trip from the browser", () => {
    expect(checkDraft({ ...draft([zip(1)]), guide }, []).project?.guide).toEqual(guide);
    expect(readDraft({ guide }).guide).toEqual(guide);
    expect(readDraft({ guide: "<script>" }).guide).toBeNull();
  });
});

describe("ZIP attachments on a project", () => {
  it("are optional", () => {
    expect(checkDraft(draft([]), []).errors).toBeNull();
  });
  it("keep their names, filenames and order", () => {
    const { project } = checkDraft(draft([zip(1), zip(2, { label: "  Skill   pack " })]), []);
    expect(project?.attachments?.map((a) => [a.label, a.filename])).toEqual([
      ["Files 1", "files-1.zip"],
      ["Skill pack", "files-2.zip"],
    ]);
  });
  it("need a link name, a safe .zip filename, no repeats, and at most ten", () => {
    expect(checkDraft(draft([zip(1, { label: " " })]), []).errors?.attachments).toMatch(/name/);
    expect(checkDraft(draft([zip(1, { filename: "files.exe" })]), []).errors?.attachments).toMatch(/\.zip/);
    expect(checkDraft(draft([zip(1, { filename: "../../etc/passwd.zip" })]), []).errors?.attachments).toMatch(/\.zip/);
    expect(checkDraft(draft([zip(1), zip(1)]), []).errors?.attachments).toMatch(/twice/);
    expect(checkDraft(draft(Array.from({ length: 11 }, (_, i) => zip(i))), []).errors?.attachments).toMatch(/10/);
  });
  it("survive the trip from the browser, dropping malformed ones", () => {
    const read = readDraft({ attachments: [zip(1), { publicId: "../x.zip", label: "bad" }, "junk", { label: "no id" }] });
    expect(read.attachments.map((a) => a.publicId)).toEqual(["shivani-garden/attachments/file1.zip"]);
  });
  it("get tidy filenames and starting labels", () => {
    expect(zipFilename("My Skill Pack (v2).ZIP")).toBe("My Skill Pack (v2).zip");
    expect(zipFilename("café/übung*.zip")).toBe("cafe-ubung.zip");
    expect(zipFilename(".zip")).toBe("download.zip");
    expect(labelFromFilename("koi-pond_files.zip")).toBe("Koi pond files");
  });
  it("are recognised by name and type", () => {
    expect(isZipFile("a.zip", "application/zip")).toBe(true);
    expect(isZipFile("a.zip", "application/x-zip-compressed")).toBe(true);
    expect(isZipFile("a.zip", "")).toBe(true);
    expect(isZipFile("a.rar", "application/zip")).toBe(false);
    expect(isZipFile("a.zip", "image/png")).toBe(false);
  });
});

describe("relaxation tracks", () => {
  it("need a title and keep the description short", () => {
    expect(checkTrack({ title: "  Rain   on leaves ", description: "" })).toEqual({ details: { title: "Rain on leaves", description: "" }, error: null });
    expect(checkTrack({ title: "" }).error).toMatch(/title/);
    expect(checkTrack({ title: "x".repeat(91) }).error).toMatch(/90/);
    expect(checkTrack({ title: "ok", description: "x".repeat(241) }).error).toMatch(/240/);
    expect(checkTrack(null).error).toBeTruthy();
  });
  it("only take audio files", () => {
    expect(isAudioFile("a.mp3", "audio/mpeg")).toBe(true);
    expect(isAudioFile("a.m4a", "audio/x-m4a")).toBe(true);
    expect(isAudioFile("a.flac", "")).toBe(true);
    expect(isAudioFile("a.mp4", "video/mp4")).toBe(false);
    expect(isAudioFile("a.exe", "application/octet-stream")).toBe(false);
  });
  it("get a starting title from the file name", () => {
    expect(titleFromFilename("02 - rain_on-leaves.mp3")).toBe("Rain on leaves");
  });
});
