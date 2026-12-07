import { describe, expect, it } from "vitest";
import { zipFiles } from "@/components/studio/zip";

describe("zipFiles", () => {
  it("stores each file with its name, size and CRC-32, and a directory at the end", async () => {
    const hello = new TextEncoder().encode("hello");
    const bytes = new Uint8Array(await zipFiles([{ name: "a.txt", data: hello }, { name: "bé.png", data: new Uint8Array([1, 2, 3]) }]).arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(14, true)).toBe(0x3610a686); // crc32("hello")
    expect(view.getUint32(22, true)).toBe(5);
    expect(new TextDecoder().decode(bytes.slice(30, 35))).toBe("a.txt");
    expect(new TextDecoder().decode(bytes.slice(35, 40))).toBe("hello");
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const directory = view.getUint32(end + 16, true);
    expect(view.getUint32(directory, true)).toBe(0x02014b50);
    expect(view.getUint32(end + 12, true)).toBe(end - directory);
  });
});
