import "./support/next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSessionToken, dashboardLock, isSignedIn, passwordMatches, verifySessionToken } from "@/lib/auth";
import { request } from "./support/next";

afterEach(() => {
  vi.unstubAllEnvs();
  request.cookie = "";
});

describe("session tokens", () => {
  it("accept their own signature until they expire", () => {
    const now = Date.now();
    const token = createSessionToken(now);
    expect(verifySessionToken(token, now)).toBe(true);
    expect(verifySessionToken(token, now + 13 * 86400_000)).toBe(true);
    expect(verifySessionToken(token, now + 15 * 86400_000)).toBe(false);
  });

  it("refuse anything tampered with", () => {
    const token = createSessionToken();
    const [v, expires, nonce, signature] = token.split(".");
    expect(verifySessionToken(`${v}.${Number(expires) + 86400_000 * 365}.${nonce}.${signature}`)).toBe(false);
    expect(verifySessionToken(`${v}.${expires}.${nonce}x.${signature}`)).toBe(false);
    expect(verifySessionToken(`${v}.${expires}.${nonce}.${signature.slice(0, -2)}AA`)).toBe(false);
    expect(verifySessionToken(`v2.${expires}.${nonce}.${signature}`)).toBe(false);
    for (const junk of ["", "a.b", "v1.x.y.z", "v1.1.2.3.4"]) expect(verifySessionToken(junk)).toBe(false);
  });

  it("stop working when the password or the secret changes", () => {
    const token = createSessionToken();
    vi.stubEnv("ADMIN_PASSWORD", "a-different-password-now");
    expect(verifySessionToken(token)).toBe(false);
    vi.unstubAllEnvs();
    vi.stubEnv("AUTH_SECRET", "another-secret-that-is-at-least-thirty-two");
    expect(verifySessionToken(token)).toBe(false);
  });

  it("are read from the cookie", async () => {
    request.cookie = createSessionToken();
    expect(await isSignedIn()).toBe(true);
    request.cookie = "forged";
    expect(await isSignedIn()).toBe(false);
  });
});

describe("the dashboard lock", () => {
  it("needs a password and a strong secret", () => {
    expect(dashboardLock()).toBeNull();
    vi.stubEnv("AUTH_SECRET", "short");
    expect(dashboardLock()).toBe("no-secret");
    expect(passwordMatches("test-password-long-enough")).toBe(false);
    vi.stubEnv("AUTH_SECRET", "");
    expect(verifySessionToken(createSessionToken())).toBe(false);
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(dashboardLock()).toBe("no-password");
    expect(passwordMatches("")).toBe(false);
  });

  it("refuses a short password in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_PASSWORD", "short");
    expect(dashboardLock()).toBe("weak-password");
  });

  it("matches the password exactly", () => {
    expect(passwordMatches("test-password-long-enough")).toBe(true);
    expect(passwordMatches("test-password-long-enough ")).toBe(false);
    expect(passwordMatches("TEST-PASSWORD-LONG-ENOUGH")).toBe(false);
  });
});
