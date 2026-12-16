import { request, sameSite } from "./support/next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runInNewContext } from "node:vm";
import { revalidatePath, updateTag } from "next/cache";
import { createSessionToken } from "@/lib/auth";
import { DEFAULT_SEASON, SEASON_SCRIPT } from "@/lib/season";
import { getDefaultSeason, SEASON_TAG } from "@/lib/site-season";
import { saveDefaultSeason } from "@/app/dashboard/actions";

const settings = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), ready: vi.fn() }));
vi.mock("@/lib/settings", () => ({ readSetting: settings.read, writeSetting: settings.write, settingsReady: settings.ready }));

beforeEach(() => {
  vi.clearAllMocks();
  settings.read.mockResolvedValue(DEFAULT_SEASON);
  settings.write.mockResolvedValue(undefined);
  settings.ready.mockResolvedValue(true);
  request.cookie = createSessionToken();
  request.headers = sameSite();
});

afterEach(() => vi.restoreAllMocks());

describe("the shared website season", () => {
  it.each(["sakura", "autumn", "winter"])("loads %s from site settings", async (season) => {
    settings.read.mockResolvedValue(season);
    expect(await getDefaultSeason()).toBe(season);
  });

  it.each([undefined, null, "summer", {}, 123])("uses winter for an invalid saved value (%s)", async (value) => {
    settings.read.mockResolvedValue(value);
    expect(await getDefaultSeason()).toBe(DEFAULT_SEASON);
  });

  it("keeps the garden available when settings cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    settings.read.mockRejectedValue(new Error("offline"));
    expect(await getDefaultSeason()).toBe(DEFAULT_SEASON);
  });
});

describe("saving the website default", () => {
  it.each(["sakura", "autumn", "winter"])("persists %s and refreshes the website", async (season) => {
    expect(await saveDefaultSeason(season)).toEqual({ ok: true });
    expect(settings.write).toHaveBeenCalledWith("default_season", season);
    expect(updateTag).toHaveBeenCalledWith(SEASON_TAG);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses signed-out requests before accessing settings", async () => {
    request.cookie = "";
    expect(await saveDefaultSeason("autumn")).toMatchObject({ ok: false });
    expect(settings.ready).not.toHaveBeenCalled();
    expect(settings.write).not.toHaveBeenCalled();
  });

  it("refuses another site's request even with a valid session", async () => {
    request.headers = sameSite({ origin: "https://evil.example", "sec-fetch-site": "cross-site" });
    expect(await saveDefaultSeason("sakura")).toMatchObject({ ok: false });
    expect(settings.ready).not.toHaveBeenCalled();
    expect(settings.write).not.toHaveBeenCalled();
  });

  it.each(["summer", null, { season: "winter" }])("refuses invalid input (%s) before accessing settings", async (value) => {
    expect(await saveDefaultSeason(value)).toMatchObject({ ok: false });
    expect(settings.ready).not.toHaveBeenCalled();
    expect(settings.write).not.toHaveBeenCalled();
  });

  it("explains a missing settings migration without claiming to save", async () => {
    settings.ready.mockResolvedValue(false);
    expect(await saveDefaultSeason("autumn")).toMatchObject({ ok: false, error: expect.stringContaining("20261210120000_site_settings.sql") });
    expect(settings.write).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("reports a failed write without invalidating the saved season", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    settings.write.mockRejectedValue(new Error("offline"));
    expect(await saveDefaultSeason("autumn")).toMatchObject({ ok: false });
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("the first-paint season", () => {
  function firstPaint(pathname: string, saved: string | null) {
    const document = { documentElement: { dataset: { season: "winter" } } };
    runInNewContext(SEASON_SCRIPT, { document, location: { pathname }, localStorage: { getItem: () => saved } });
    return document.documentElement.dataset.season;
  }

  it("honors a visitor's choice on public pages", () => {
    expect(firstPaint("/projects", "autumn")).toBe("autumn");
  });

  it.each(["/dashboard", "/dashboard/music", "/dashboard/login"])("keeps the website default on %s", (path) => {
    expect(firstPaint(path, "sakura")).toBe("winter");
  });

  it("ignores an invalid visitor choice", () => {
    expect(firstPaint("/", "summer")).toBe("winter");
  });
});
