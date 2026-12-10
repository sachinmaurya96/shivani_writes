import { describe, expect, it } from "vitest";
import { checkMemory, jpegSize, MEMORY_RULES } from "@/lib/memory-input";

/** The smallest valid-looking JPEG: SOI, an APP0 segment, a SOF0 header with the given size, EOI. */
function jpeg(width: number, height: number, padding = 0) {
  const app0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00];
  const sof = [0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof, ...new Array(padding).fill(0), 0xff, 0xd9]);
}
const dataUrl = (bytes: Uint8Array) => `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;

const NOW = new Date("2026-12-07T10:00:00Z");
const valid = (over: Record<string, unknown> = {}) => ({
  photo: dataUrl(jpeg(600, 600)),
  frame: "sakura",
  seed: 12345,
  words: "the koi came to say hello",
  name: "Mei",
  takenAt: "2026-12-07",
  website: "",
  ...over,
});
const error = (input: unknown) => {
  const result = checkMemory(input, NOW);
  return result.ok ? null : result.error;
};

describe("jpegSize", () => {
  it("reads the size from the frame header", () => {
    expect(jpegSize(jpeg(600, 600))).toEqual({ width: 600, height: 600 });
    expect(jpegSize(jpeg(1024, 768))).toEqual({ width: 1024, height: 768 });
  });
  it("refuses things that aren't JPEGs", () => {
    expect(jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(jpegSize(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(jpegSize(new Uint8Array([]))).toBeNull();
  });
});

describe("checkMemory", () => {
  it("accepts a print from the booth and tidies its text", () => {
    const result = checkMemory(valid({ words: "  the koi\ncame   to say hello ", name: " Mei " }), NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.memory).toMatchObject({ width: 600, height: 600, frame: "sakura", seed: 12345, words: "the koi came to say hello", name: "Mei", takenAt: "2026-12-07" });
  });

  it("treats a missing name as unsigned", () => {
    const result = checkMemory(valid({ name: undefined }), NOW);
    expect(result.ok && result.memory.name).toBe(null);
  });

  it("refuses anything with the hidden bot field filled in", () => {
    expect(error(valid({ website: "https://spam.example" }))).toBeTruthy();
  });

  it("refuses photos that aren't square JPEGs of a sensible size", () => {
    expect(error(valid({ photo: "data:image/png;base64,iVBORw0KGgo=" }))).toMatch(/photo/);
    expect(error(valid({ photo: dataUrl(jpeg(600, 400)) }))).toMatch(/square/);
    expect(error(valid({ photo: dataUrl(jpeg(100, 100)) }))).toMatch(/square/);
    expect(error(valid({ photo: dataUrl(jpeg(4000, 4000)) }))).toMatch(/square/);
    expect(error(valid({ photo: "data:image/jpeg;base64,not base64!!" }))).toMatch(/photo/);
    expect(error(valid({ photo: dataUrl(jpeg(600, 600, MEMORY_RULES.photoBytes)) }))).toMatch(/photo/);
    expect(error(valid({ photo: 42 }))).toMatch(/photo/);
  });

  it("only takes the four frames", () => {
    expect(error(valid({ frame: "rose" }))).toMatch(/frame/);
    for (const frame of ["sakura", "wisteria", "maple", "snow"]) expect(error(valid({ frame }))).toBeNull();
    expect(error(valid({ frame: undefined }))).toMatch(/frame/);
  });

  it("only takes whole, non-negative seeds that fit the database", () => {
    for (const seed of [-1, 1.5, 2 ** 31, "5", NaN, Infinity]) expect(error(valid({ seed }))).toBeTruthy();
    expect(error(valid({ seed: 0 }))).toBeNull();
    expect(error(valid({ seed: 2 ** 31 - 1 }))).toBeNull();
  });

  it("limits words and names, and keeps links out", () => {
    expect(error(valid({ words: "a".repeat(81) }))).toMatch(/80/);
    expect(error(valid({ words: "a".repeat(80) }))).toBeNull();
    expect(error(valid({ words: "visit www.spam.example" }))).toMatch(/links/);
    expect(error(valid({ words: "cheap pills at spam.com" }))).toMatch(/links/);
    expect(error(valid({ words: "https://x" }))).toMatch(/links/);
    expect(error(valid({ name: "a".repeat(25) }))).toMatch(/24/);
    expect(error(valid({ name: "<script>" }))).toMatch(/letters/);
    expect(error(valid({ name: "spam.com" }))).toBeTruthy();
    expect(error(valid({ name: "Zoë O’Neil" }))).toBeNull();
    expect(error(valid({ words: 5 }))).toBeTruthy();
  });

  it("strips invisible and direction-changing characters", () => {
    const sneaky = `hello${String.fromCharCode(0x202e)}world${String.fromCharCode(0x200b)}`;
    const result = checkMemory(valid({ words: sneaky }), NOW);
    expect(result.ok && result.memory.words).toBe("helloworld");
  });

  it("only takes real dates close to today", () => {
    expect(error(valid({ takenAt: "2026-02-31" }))).toMatch(/date/);
    expect(error(valid({ takenAt: "07/12/2026" }))).toMatch(/date/);
    expect(error(valid({ takenAt: "2026-11-29" }))).toMatch(/date/);
    expect(error(valid({ takenAt: "2026-12-09" }))).toMatch(/date/);
    expect(error(valid({ takenAt: "2026-11-30" }))).toBeNull();
    expect(error(valid({ takenAt: "2026-12-08" }))).toBeNull();
  });

  it("ignores ids and timestamps sent by the browser", () => {
    const result = checkMemory(valid({ id: "chosen-by-visitor", createdAt: "1999-01-01", status: "approved" }), NOW);
    expect(result.ok).toBe(true);
    if (result.ok) expect(Object.keys(result.memory).sort()).toEqual(["frame", "height", "name", "photo", "seed", "takenAt", "width", "words"]);
  });

  it("copes with junk", () => {
    for (const junk of [null, undefined, 5, "text", [], [valid()]]) expect(error(junk)).toBeTruthy();
  });
});
