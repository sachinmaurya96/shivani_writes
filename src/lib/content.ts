import "server-only";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, list, put } from "@vercel/blob";
import { cache } from "react";
import { sampleProjects } from "./projects";
import type { Project } from "./types";

/**
 * Where the dashboard keeps your projects.
 *
 * - With Vercel Blob connected (BLOB_READ_WRITE_TOKEN is set), each save is a
 *   new JSON file in the store, so the live site changes without a deploy.
 * - Without it, projects go to content/projects.json and uploads to
 *   public/uploads/, ready to commit and deploy.
 *
 * Until the first save, the sample projects in src/lib/projects.ts stand in.
 */
export type Storage = "blob" | "files";

export const storage = (): Storage => (process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "files");

/** On Vercel the disk is read-only, so without Blob the dashboard can look but not save. */
export const canSave = () => storage() === "blob" || !process.env.VERCEL;

const FILE = path.join(process.cwd(), "content", "projects.json");
/** Every save gets a new, unguessable name; the newest wins and a few older ones stay as history. */
const PREFIX = "cms/projects-";
const HISTORY = 10;

export const byNewest = (a: Project, b: Project) => +new Date(b.date) - +new Date(a.date);
const newestFirst = <T extends { pathname: string }>(blobs: T[]) => [...blobs].sort((a, b) => b.pathname.localeCompare(a.pathname));

async function readFromFile(): Promise<Project[] | null> {
  try {
    return JSON.parse(await readFile(FILE, "utf8")) as Project[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function readFromBlob(): Promise<Project[] | null> {
  const [newest] = newestFirst((await list({ prefix: PREFIX })).blobs);
  if (!newest) return null;
  // the address changes with every save, so a cached copy is never stale
  const res = await fetch(newest.url, { cache: "force-cache" });
  if (!res.ok) throw new Error(`Couldn't read your saved projects (${res.status}).`);
  return (await res.json()) as Project[];
}

/** Every project, drafts included, newest first. */
export const loadProjects = cache(async (): Promise<Project[]> => {
  // a store with nothing in it yet starts from the deployed file, then the samples
  const saved = (storage() === "blob" ? await readFromBlob() : null) ?? (await readFromFile());
  return [...(saved ?? sampleProjects)].sort(byNewest);
});

export async function saveProjects(projects: Project[]) {
  const body = JSON.stringify([...projects].sort(byNewest), null, 2);
  if (storage() === "blob") {
    await put(`${PREFIX}${Date.now()}.json`, body, {
      access: "public",
      addRandomSuffix: true,
      contentType: "application/json",
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    });
    const old = newestFirst((await list({ prefix: PREFIX })).blobs).slice(HISTORY);
    if (old.length) await del(old.map((b) => b.url));
    return;
  }
  if (!canSave()) throw new Error("This copy of the site can't save. Connect Vercel Blob to edit it here.");
  await mkdir(path.dirname(FILE), { recursive: true });
  // write then rename, so a crash mid-save never leaves half a file
  const temp = `${FILE}.${process.pid}.tmp`;
  await writeFile(temp, `${body}\n`);
  await rename(temp, FILE);
}

const mediaOf = (p: Project) => (p.media.type === "video" ? [p.media.src, p.media.poster] : [p.media.src]);

/** Deletes files the dashboard uploaded that no project uses any more. Never touches anything else. */
export async function removeUnusedMedia(before: Project[], after: Project[]) {
  const used = new Set(after.flatMap(mediaOf));
  const unused = [...new Set(before.flatMap(mediaOf))].filter((url) => !used.has(url));
  const blobs = unused.filter((url) => url.includes(".public.blob.vercel-storage.com/projects/"));
  if (blobs.length && storage() === "blob") await del(blobs).catch(() => {});
  for (const url of unused.filter((u) => /^\/uploads\/[\w.-]+$/.test(u))) {
    await unlink(path.join(process.cwd(), "public", url)).catch(() => {});
  }
}

/** Tags already in use, most used first, to suggest in the editor. */
export function tagsInUse(projects: Project[]) {
  const uses = new Map<string, number>();
  for (const t of projects.flatMap((p) => p.tags)) uses.set(t, (uses.get(t) ?? 0) + 1);
  return [...uses].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

/* What the public pages see: published projects only. */

export async function getProjects(): Promise<Project[]> {
  return (await loadProjects()).filter((p) => !p.draft);
}

export async function getProject(slug: string): Promise<Project | null> {
  return (await getProjects()).find((p) => p.slug === slug) ?? null;
}

/** The pinned project, or the newest when nothing is pinned. */
export async function getFeaturedProject(): Promise<Project | null> {
  const projects = await getProjects();
  return projects.find((p) => p.featured) ?? projects[0] ?? null;
}
