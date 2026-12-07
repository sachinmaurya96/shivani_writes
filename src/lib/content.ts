import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { requireAdmin } from "./auth";
import { db, StoreError } from "./db";
import { toRecord } from "./project-record";
import type { Project, ProjectMedia, StoryDoc } from "./types";

/**
 * Projects, kept in Supabase. Public pages get published projects only, through
 * a cache that the dashboard refreshes whenever something changes. The dashboard
 * gets everything, drafts included, and each of its functions checks the session.
 */
export const PROJECTS_TAG = "projects";

const COLUMNS =
  "slug,title,summary,description,story,media_type,media_src,media_public_id,media_alt,media_width,media_height,poster_src,poster_public_id,demo_url,github_url,tags,made_on,prompt,status,featured";

interface ProjectRow {
  slug: string;
  title: string;
  summary: string;
  description: string[];
  story: StoryDoc | null;
  media_type: "image" | "video";
  media_src: string;
  media_public_id: string | null;
  media_alt: string;
  media_width: number;
  media_height: number;
  poster_src: string | null;
  poster_public_id: string | null;
  demo_url: string | null;
  github_url: string | null;
  tags: string[];
  made_on: string;
  prompt: string | null;
  status: "draft" | "published";
  featured: boolean;
}

function toProject(row: ProjectRow): Project {
  const picture = { src: row.media_src, alt: row.media_alt, width: row.media_width, height: row.media_height, ...(row.media_public_id && { publicId: row.media_public_id }) };
  const media: ProjectMedia =
    row.media_type === "video"
      ? { type: "video", ...picture, poster: row.poster_src ?? "", ...(row.poster_public_id && { posterPublicId: row.poster_public_id }) }
      : { type: "image", ...picture };
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    description: row.description,
    ...(row.story && { story: row.story }),
    media,
    ...(row.demo_url && { demoUrl: row.demo_url }),
    ...(row.github_url && { githubUrl: row.github_url }),
    tags: row.tags,
    date: row.made_on,
    ...(row.featured && { featured: true }),
    ...(row.prompt && { prompt: row.prompt }),
    ...(row.status === "draft" && { draft: true }),
  };
}

async function selectProjects(which: "published" | "all") {
  let query = db().from("projects").select(COLUMNS);
  if (which === "published") query = query.eq("status", "published");
  const { data, error } = await query.order("made_on", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw new StoreError("Loading projects", error);
  return (data as ProjectRow[]).map(toProject);
}

// only ever published projects, so nothing in this cache can expose a draft
const publishedProjects = unstable_cache(() => selectProjects("published"), ["published-projects", "v1"], {
  tags: [PROJECTS_TAG],
  revalidate: 3600,
});

/* What the public pages see. */

/** Published projects, newest first. */
export const getProjects = cache(() => publishedProjects());

export async function getProject(slug: string): Promise<Project | null> {
  return (await getProjects()).find((p) => p.slug === slug) ?? null;
}

/** The pinned project, or the newest when nothing is pinned. */
export async function getFeaturedProject(): Promise<Project | null> {
  const projects = await getProjects();
  return projects.find((p) => p.featured) ?? projects[0] ?? null;
}

/* The dashboard's own. */

/** Every project, drafts included, newest first. */
export async function loadProjects() {
  await requireAdmin();
  return selectProjects("all");
}

export async function loadProject(slug: string) {
  await requireAdmin();
  const { data, error } = await db().from("projects").select(COLUMNS).eq("slug", slug).maybeSingle();
  if (error) throw new StoreError("Loading a project", error);
  return data ? toProject(data as ProjectRow) : null;
}

/** Links already used by projects other than `except`. */
export async function takenSlugs(except: string | null) {
  await requireAdmin();
  const { data, error } = await db().from("projects").select("slug");
  if (error) throw new StoreError("Loading project links", error);
  return (data as { slug: string }[]).map((r) => r.slug).filter((s) => s !== except);
}

export type SaveFailure = "slug-taken" | "media-unavailable" | "not-found";

/** Creates or updates a project in one transaction (see save_project). Returns its slug, or why it couldn't. */
export async function saveProjectRecord(project: Project, originalSlug: string | null): Promise<{ slug: string } | { failure: SaveFailure }> {
  await requireAdmin();
  const { data, error } = await db().rpc("save_project", { p_original_slug: originalSlug, p_project: toRecord(project) });
  if (!error) return { slug: data as string };
  if (error.code === "23505" && /projects_slug_key/.test(`${error.message} ${error.details}`)) return { failure: "slug-taken" };
  if (error.message === "media_unavailable") return { failure: "media-unavailable" };
  if (error.message === "project_not_found") return { failure: "not-found" };
  throw new StoreError("Saving a project", error);
}

/** Deletes a project and returns it as it was (to tidy away its uploads), or null if it wasn't there. */
export async function deleteProjectRecord(slug: string) {
  await requireAdmin();
  const { data, error } = await db().from("projects").delete().eq("slug", slug).select(COLUMNS);
  if (error) throw new StoreError("Deleting a project", error);
  const [row] = data as ProjectRow[];
  return row ? toProject(row) : null;
}

/** Pins a published project to the home page (unpinning the rest), or unpins it. */
export async function setFeatured(slug: string, featured: boolean) {
  await requireAdmin();
  const { data, error } = await db().rpc("set_project_featured", { p_slug: slug, p_featured: featured });
  if (error) throw new StoreError("Pinning a project", error);
  return data === true;
}

/** Moves a project between the live site and drafts. */
export async function setPublished(slug: string, published: boolean) {
  await requireAdmin();
  const { error } = await db()
    .from("projects")
    .update({ status: published ? "published" : "draft" })
    .eq("slug", slug);
  if (error) throw new StoreError("Publishing a project", error);
}

/** Tags already in use, most used first, to suggest in the editor. */
export function tagsInUse(projects: Project[]) {
  const uses = new Map<string, number>();
  for (const t of projects.flatMap((p) => p.tags)) uses.set(t, (uses.get(t) ?? 0) + 1);
  return [...uses].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}
