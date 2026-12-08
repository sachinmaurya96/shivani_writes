import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { requireAdmin } from "./auth";
import type { PostgrestError } from "@supabase/supabase-js";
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
  "slug,title,summary,description,story,media_type,media_src,media_public_id,media_alt,media_width,media_height,poster_src,poster_public_id,demo_url,github_url,tags,made_on,prompt,status,featured,updated_at";
// each project's ZIP downloads come along, in order (see toProject)
const WITH_ATTACHMENTS = `${COLUMNS},project_attachments(id,label,filename,bytes,src,public_id,position)`;

/**
 * Runs a projects query with their attachments, or without them while the
 * attachments migration (20261208120000) hasn't been applied yet, so the site
 * keeps working if the code is deployed first.
 */
async function withAttachments(run: (columns: string) => PromiseLike<{ data: unknown; error: PostgrestError | null }>) {
  const first = await run(WITH_ATTACHMENTS);
  if (!first.error || !["PGRST200", "PGRST205", "42P01"].includes(first.error.code ?? "")) return first;
  console.warn("Project attachments aren't in the database yet; run supabase/migrations/20261208120000_music_and_attachments.sql.");
  return run(COLUMNS);
}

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
  updated_at: string;
  project_attachments?: { id: string; label: string; filename: string; bytes: number; src: string; public_id: string; position: number }[];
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
    updatedAt: row.updated_at,
    attachments: [...(row.project_attachments ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((a) => ({ id: a.id, publicId: a.public_id, src: a.src, label: a.label, filename: a.filename, bytes: a.bytes })),
  };
}

async function selectProjects(which: "published" | "all") {
  const { data, error } = await withAttachments((columns) => {
    let query = db().from("projects").select(columns);
    if (which === "published") query = query.eq("status", "published");
    return query.order("made_on", { ascending: false }).order("created_at", { ascending: false });
  });
  if (error) throw new StoreError("Loading projects", error);
  return (data as unknown as ProjectRow[]).map(toProject);
}

// only ever published projects, so nothing in this cache can expose a draft.
// The cache outlives builds and deployments: change the version whenever the shape of a project changes.
const publishedProjects = unstable_cache(() => selectProjects("published"), ["published-projects", "v3"], {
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
  const { data, error } = await withAttachments((columns) => db().from("projects").select(columns).eq("slug", slug).maybeSingle());
  if (error) throw new StoreError("Loading a project", error);
  return data ? toProject(data as unknown as ProjectRow) : null;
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

/** Deletes a project (its attachments go with it) and returns it as it was, to tidy away its uploads, or null if it wasn't there. */
export async function deleteProjectRecord(slug: string) {
  const existing = await loadProject(slug);
  if (!existing) return null;
  const { error } = await db().from("projects").delete().eq("slug", slug);
  if (error) throw new StoreError("Deleting a project", error);
  return existing;
}

/** A ZIP download on a published project, for its download link; null for drafts or anything else. */
export async function attachmentForDownload(slug: string, id: string) {
  const { data, error } = await db()
    .from("project_attachments")
    .select("public_id,filename,projects!inner(slug,status)")
    .eq("id", id)
    .eq("projects.slug", slug)
    .eq("projects.status", "published")
    .maybeSingle();
  if (error) throw new StoreError("Finding a download", error);
  return data ? { publicId: (data as { public_id: string }).public_id, filename: (data as { filename: string }).filename } : null;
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
