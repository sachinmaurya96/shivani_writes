import { Redirect, request, sameSite } from "./support/next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionToken } from "@/lib/auth";

// any database or Cloudinary call fails the test's expectations: refused requests must not get that far
const touched = vi.hoisted(() => ({ db: 0, cloudinary: 0, limits: true }));

vi.mock("@/lib/db", () => ({
  db: () => {
    touched.db++;
    throw new Error("the database was reached");
  },
  StoreError: class StoreError extends Error {},
}));

vi.mock("@/lib/cloudinary", async (original) => {
  const real = await original<typeof import("@/lib/cloudinary")>();
  const reached = async () => {
    touched.cloudinary++;
    throw new Error("Cloudinary was reached");
  };
  return { ...real, findAsset: reached, destroyAsset: reached, uploadPrivatePhoto: reached, readUploadLimits: async () => real.FREE_PLAN_LIMITS };
});

vi.mock("@/lib/rate-limit", async (original) => ({
  ...(await original<typeof import("@/lib/rate-limit")>()),
  withinLimits: vi.fn(async () => touched.limits),
}));

const actions = await import("@/app/dashboard/actions");
const upload = await import("@/app/api/dashboard/upload/route");
const photo = await import("@/app/api/dashboard/memories/[id]/photo/route");
const memories = await import("@/app/api/memories/route");
const download = await import("@/app/projects/[slug]/download/[id]/route");
const ID = "7b0e6a52-41b9-4c0b-9a0e-3d5f2a1b9c11";

const signedIn = () => (request.cookie = createSessionToken());
const post = (url: string, body: unknown, headers: Headers) =>
  new Request(`https://garden.test${url}`, { method: "POST", body: JSON.stringify(body), headers: new Headers([...headers, ["content-type", "application/json"]]) });

beforeEach(() => {
  touched.db = 0;
  touched.cloudinary = 0;
  touched.limits = true;
  request.cookie = "";
  request.headers = sameSite();
});

async function redirectsToLogin(run: () => Promise<unknown>) {
  await expect(run()).rejects.toEqual(new Redirect("/dashboard/login"));
}

describe("dashboard actions when signed out", () => {
  it("refuse to save", async () => {
    const result = await actions.saveProject({ title: "x" }, null);
    expect(result).toMatchObject({ ok: false, message: expect.stringMatching(/signed out/) });
    expect(await actions.savePrompt({ title: "x" }, null)).toMatchObject({ ok: false, message: expect.stringMatching(/signed out/) });
  });

  it("refuse to delete, pin, publish or moderate", async () => {
    await redirectsToLogin(() => actions.deleteProject("koi-pond"));
    await redirectsToLogin(() => actions.togglePin("koi-pond", false));
    await redirectsToLogin(() => actions.setDraft("koi-pond", false));
    await redirectsToLogin(() => actions.approveMemory(ID));
    await redirectsToLogin(() => actions.rejectMemory(ID));
    await redirectsToLogin(() => actions.removeMemory(ID));
    await redirectsToLogin(() => actions.removeTrack(ID));
    await redirectsToLogin(() => actions.deletePrompt("neon-koi"));
    await redirectsToLogin(() => actions.setPromptDraft("neon-koi", false));
  });

  it("refuse to add or edit relaxation tracks", async () => {
    expect(await actions.addTrack("shivani-garden/music/abc", { title: "Rain" })).toMatchObject({ ok: false, error: expect.stringMatching(/signed out/) });
    expect(await actions.updateTrack(ID, { title: "Rain" })).toMatchObject({ ok: false, error: expect.stringMatching(/signed out/) });
  });

  it("refuse a forged session cookie", async () => {
    request.cookie = `${createSessionToken().slice(0, -4)}AAAA`;
    await redirectsToLogin(() => actions.deleteProject("koi-pond"));
  });

  afterEachCheckNothingReached();
});

describe("dashboard actions sent from another site", () => {
  it("are refused even with a valid session", async () => {
    signedIn();
    request.headers = sameSite({ origin: "https://evil.example", "sec-fetch-site": "cross-site" });
    expect(await actions.saveProject({ title: "x" }, null)).toMatchObject({ ok: false });
    await redirectsToLogin(() => actions.deleteProject("koi-pond"));
    expect(await actions.savePrompt({ title: "x" }, null)).toMatchObject({ ok: false });
    await redirectsToLogin(() => actions.deletePrompt("neon-koi"));
    await redirectsToLogin(() => actions.approveMemory(ID));
    request.headers = new Headers({ host: "garden.test" }); // no Origin at all
    await redirectsToLogin(() => actions.removeMemory(ID));
  });

  it("include sign-in, which refuses without checking the password", async () => {
    request.headers = sameSite({ origin: "https://evil.example", "sec-fetch-site": "cross-site" });
    const form = new FormData();
    form.set("password", "test-password-long-enough");
    expect(await actions.login(undefined, form)).toEqual({ error: expect.stringMatching(/dashboard/) });
  });

  afterEachCheckNothingReached();
});

describe("sign-in", () => {
  it("rejects a wrong password", async () => {
    const form = new FormData();
    form.set("password", "not-the-password");
    expect(await actions.login(undefined, form)).toEqual({ error: "That password isn't right." });
  });

  it("stops after too many tries", async () => {
    touched.limits = false;
    const form = new FormData();
    form.set("password", "test-password-long-enough");
    expect(await actions.login(undefined, form)).toEqual({ error: expect.stringMatching(/Too many tries/) });
  });

  it("lets the right password in", async () => {
    const form = new FormData();
    form.set("password", "test-password-long-enough");
    await expect(actions.login(undefined, form)).rejects.toEqual(new Redirect("/dashboard"));
  });
});

describe("a signed-in request from the dashboard", () => {
  it("gets past the guard (and only then reaches the database)", async () => {
    signedIn();
    const result = await actions.saveProject({ title: "x" }, null);
    expect(result).toMatchObject({ ok: false, message: expect.stringMatching(/Saving didn't work/) });
    expect(touched.db).toBeGreaterThan(0);
  });
});

describe("upload route", () => {
  it("refuses other sites and signed-out requests", async () => {
    expect((await upload.POST(post("/api/dashboard/upload", { purpose: "media", type: "image/webp", bytes: 10 }, new Headers({ host: "garden.test", origin: "https://evil.example" })))).status).toBe(403);
    expect((await upload.POST(post("/api/dashboard/upload", { purpose: "media", type: "image/webp", bytes: 10 }, sameSite()))).status).toBe(401);
    const del = new Request("https://garden.test/api/dashboard/upload", { method: "DELETE", body: JSON.stringify({ publicId: "shivani-garden/projects/abc" }), headers: new Headers([...sameSite(), ["content-type", "application/json"]]) });
    expect((await upload.DELETE(del)).status).toBe(401);
  });

  it("checks the kind and size of file before allowing an upload", async () => {
    signedIn();
    const ask = (body: unknown) => upload.POST(post("/api/dashboard/upload", body, sameSite()));
    expect((await ask({ purpose: "media", type: "application/pdf", bytes: 10 })).status).toBe(415);
    expect((await ask({ purpose: "poster", type: "video/mp4", bytes: 10 })).status).toBe(415);
    expect((await ask({ purpose: "poster", type: "image/gif", bytes: 10 })).status).toBe(415);
    expect((await ask({ purpose: "media", type: "image/webp", bytes: 11 * 1024 * 1024 })).status).toBe(413);
    expect((await ask({ purpose: "media", type: "video/mp4", bytes: 101 * 1024 * 1024 })).status).toBe(413);
    expect((await ask({ purpose: "media", type: "image/webp", bytes: 0 })).status).toBe(400);
    expect((await ask({ purpose: "avatar", type: "image/webp", bytes: 10 })).status).toBe(400);
  });

  it("only takes audio for tracks and ZIPs for attachments, within their limits", async () => {
    signedIn();
    const ask = (body: unknown) => upload.POST(post("/api/dashboard/upload", body, sameSite()));
    expect((await ask({ purpose: "audio", type: "video/mp4", name: "a.mp4", bytes: 10 })).status).toBe(415);
    expect((await ask({ purpose: "audio", type: "audio/mpeg", name: "a.mp3", bytes: 51 * 1024 * 1024 })).status).toBe(413);
    expect((await ask({ purpose: "attachment", type: "application/zip", name: "a.rar", bytes: 10 })).status).toBe(415);
    expect((await ask({ purpose: "attachment", type: "application/x-msdownload", name: "a.zip", bytes: 10 })).status).toBe(415);
    expect((await ask({ purpose: "attachment", type: "application/zip", name: "a.zip", bytes: 11 * 1024 * 1024 })).status).toBe(413);
  });

  it("only lets go of uploads in the site's own folder", async () => {
    signedIn();
    const del = (publicId: string) =>
      upload.DELETE(new Request("https://garden.test/api/dashboard/upload", { method: "DELETE", body: JSON.stringify({ publicId }), headers: new Headers([...sameSite(), ["content-type", "application/json"]]) }));
    expect((await del("someone-else/photo")).status).toBe(400);
    expect((await del("shivani-garden/memories/abc")).status).toBe(400);
  });

  afterEachCheckNothingReached();
});

describe("ZIP download route", () => {
  it("turns away malformed addresses before looking anything up", async () => {
    for (const [slug, id] of [["koi", "not-an-id"], ["../etc", ID], ["Koi Pond", ID]]) {
      const res = await download.GET(new Request("https://garden.test/x"), { params: Promise.resolve({ slug, id }) });
      expect(res.status).toBe(404);
    }
  });
  afterEachCheckNothingReached();
});

describe("memory photo preview", () => {
  it("is for the signed-in dashboard only", async () => {
    const res = await photo.GET(new Request(`https://garden.test/api/dashboard/memories/${ID}/photo`), { params: Promise.resolve({ id: ID }) });
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });
  afterEachCheckNothingReached();
});

describe("memory wall endpoint", () => {
  const valid = { photo: "data:image/png;base64,AAAA", frame: "sakura", seed: 1, words: "hi", takenAt: new Date().toISOString().slice(0, 10), website: "" };

  it("refuses prints sent from other sites or in the wrong format", async () => {
    expect((await memories.POST(post("/api/memories", valid, new Headers({ host: "garden.test", origin: "https://evil.example" })))).status).toBe(403);
    const plain = new Request("https://garden.test/api/memories", { method: "POST", body: "x", headers: new Headers([...sameSite(), ["content-type", "text/plain"]]) });
    expect((await memories.POST(plain)).status).toBe(415);
  });

  it("rejects invalid prints before storing anything", async () => {
    const res = await memories.POST(post("/api/memories", valid, sameSite()));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, error: expect.stringMatching(/photo/) });
    const junk = new Request("https://garden.test/api/memories", { method: "POST", body: "{not json", headers: new Headers([...sameSite(), ["content-type", "application/json"]]) });
    expect((await memories.POST(junk)).status).toBe(400);
  });

  it("refuses oversized bodies", async () => {
    const big = post("/api/memories", { ...valid, photo: `data:image/jpeg;base64,${"A".repeat(800 * 1024)}` }, sameSite());
    expect((await memories.POST(big)).status).toBe(413);
  });

  it("turns away repeated submissions", async () => {
    touched.limits = false;
    const res = await memories.POST(post("/api/memories", valid, sameSite()));
    expect(res.status).toBe(429);
  });

  it("checks paging input", async () => {
    const get = (query: string) => memories.GET(Object.assign(new Request(`https://garden.test/api/memories${query}`), { nextUrl: new URL(`https://garden.test/api/memories${query}`) }) as never);
    expect((await get("?cursor=nope")).status).toBe(400);
    expect((await get("?limit=0")).status).toBe(400);
    expect((await get("?limit=25")).status).toBe(400);
    expect((await get("?limit=abc")).status).toBe(400);
  });

  afterEachCheckNothingReached();
});

/** After every test in the group: a refused request never got as far as the database or Cloudinary. */
function afterEachCheckNothingReached() {
  afterEach(() => {
    expect(touched).toMatchObject({ db: 0, cloudinary: 0 });
  });
}
