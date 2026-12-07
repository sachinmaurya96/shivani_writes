import "./support/next";
import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor, isMemoryId } from "@/lib/memory-store";

const ID = "7b0e6a52-41b9-4c0b-9a0e-3d5f2a1b9c11";

describe("wall cursors", () => {
  it("round-trip the position where a page ended", () => {
    const cursor = encodeCursor({ created_at: "2026-12-07T10:11:12.123456+00:00", id: ID });
    expect(decodeCursor(cursor)).toEqual({ createdAt: "2026-12-07T10:11:12.123456+00:00", id: ID });
  });
  it("refuse anything this site didn't make", () => {
    const encode = (text: string) => Buffer.from(text).toString("base64url");
    for (const bad of ["", "%%%", encode(`yesterday|${ID}`), encode("2026-12-07T10:11:12Z|not-a-uuid"), encode(`2026-12-07T10:11:12Z|${ID}|extra`), encode(`2026-12-07T10:11:12Z"),id.gt.(|${ID}`), "a".repeat(200)]) {
      expect(decodeCursor(bad)).toBeNull();
    }
  });
  it("know memory ids", () => {
    expect(isMemoryId(ID)).toBe(true);
    expect(isMemoryId("1 or 1=1")).toBe(false);
    expect(isMemoryId(5)).toBe(false);
  });
});
