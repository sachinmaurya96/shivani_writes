import { describe, expect, it } from "vitest";
import { isSameOrigin, visitorKey } from "@/lib/request";

const h = (init: Record<string, string>) => new Headers(init);

describe("isSameOrigin", () => {
  it("accepts requests from pages on this site", () => {
    expect(isSameOrigin(h({ host: "garden.test", origin: "https://garden.test" }))).toBe(true);
    expect(isSameOrigin(h({ host: "localhost:3000", origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isSameOrigin(h({ host: "internal:3000", "x-forwarded-host": "garden.test", origin: "https://garden.test" }))).toBe(true);
  });
  it("refuses other sites, missing origins and cross-site fetches", () => {
    expect(isSameOrigin(h({ host: "garden.test", origin: "https://evil.example" }))).toBe(false);
    expect(isSameOrigin(h({ host: "garden.test" }))).toBe(false);
    expect(isSameOrigin(h({ host: "garden.test", origin: "https://garden.test", "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(isSameOrigin(h({ host: "garden.test", origin: "null" }))).toBe(false);
    expect(isSameOrigin(h({ host: "garden.test", origin: "https://garden.test.evil.example" }))).toBe(false);
  });
});

describe("visitorKey", () => {
  it("hashes the address instead of keeping it", () => {
    const key = visitorKey(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }));
    expect(key).not.toContain("203.0.113.7");
    expect(key).toBe(visitorKey(h({ "x-forwarded-for": "203.0.113.7" })));
    expect(key).not.toBe(visitorKey(h({ "x-forwarded-for": "203.0.113.8" })));
  });
});
