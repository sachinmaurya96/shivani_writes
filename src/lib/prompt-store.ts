import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { requireAdmin } from "./auth";
import { db, StoreError } from "./db";
import { toPromptRecord } from "./prompt-draft";
import type { GalleryItem, PromptPost, StoryDoc } from "./types";

/**
 * AI prompt posts, kept in Supabase with their galleries. Public pages get the
 * published ones through a cache the dashboard refreshes on every change; the
 * dashboard gets everything, drafts included, and each of its functions checks
 * the session. Until migration 20261215120000 has run there are no posts, and
 * the site carries on without them.
 */
export const PROMPTS_TAG = "prompts";

const COLUMNS = "slug,title,subtitle,intro,prompt,body,tags,made_on,status,updated_at,prompt_media(media_type,src,public_id,alt,width,height,poster_src,poster_public_id,focus_x,focus_y,position)";
const MISSING = ["PGRST200", "PGRST202", "PGRST205", "42P01", "42883"];
const isMissing = (error: PostgrestError | null) => Boolean(error && MISSING.includes(error.code ?? ""));
export const SETUP_NEEDED = "One setup step first: run supabase/migrations/20261215120000_prompt_posts.sql in Supabase, then try again.";

interface PromptRow {
  slug: string;
  title: string;
  subtitle: string;
  intro: string;
  prompt: string;
  body: StoryDoc | null;
  tags: string[];
  made_on: string;
  status: "draft" | "published";
  updated_at: string;
  prompt_media: {
    media_type: "image" | "video";
    src: string;
    public_id: string;
    alt: string;
    width: number;
    height: number;
    poster_src: string | null;
    poster_public_id: string | null;
    focus_x: number;
    focus_y: number;
    position: number;
  }[];
}

function toPost(row: PromptRow): PromptPost {
  const gallery = [...(row.prompt_media ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((m): GalleryItem => {
      const base = { src: m.src, publicId: m.public_id, alt: m.alt, width: m.width, height: m.height, focus: { x: m.focus_x, y: m.focus_y } };
      return m.media_type === "video" ? { type: "video", ...base, poster: m.poster_src ?? "", posterPublicId: m.poster_public_id ?? "" } : { type: "image", ...base };
    });
  return {
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    intro: row.intro,
    gallery,
    prompt: row.prompt,
    ...(row.body && { body: row.body }),
    tags: row.tags,
    date: row.made_on,
    ...(row.status === "draft" && { draft: true }),
    updatedAt: row.updated_at,
  };
}

/** The posts, newest first, or null when the database isn't set up for them yet. */
async function selectPrompts(which: "published" | "all"): Promise<PromptPost[] | null> {
  let query = db().from("prompt_posts").select(COLUMNS);
  if (which === "published") query = query.eq("status", "published");
  const { data, error } = await query.order("made_on", { ascending: false }).order("created_at", { ascending: false });
  if (isMissing(error)) return null;
  if (error) throw new StoreError("Loading prompts", error);
  return (data as unknown as PromptRow[]).map(toPost);
}

// only ever published posts, so nothing in this cache can expose a draft;
// other copies of the site (they share the database) look again every minute
const publishedPrompts = unstable_cache(async () => (await selectPrompts("published")) ?? [], ["published-prompts", "v1"], {
  tags: [PROMPTS_TAG],
  revalidate: 60,
});

/* What the public pages see. */

/** Published prompt posts, newest first. */
export const getPrompts = cache(() => publishedPrompts());

export async function getPrompt(slug: string): Promise<PromptPost | null> {
  return (await getPrompts()).find((p) => p.slug === slug) ?? null;
}

/* The dashboard's own. */

/** Every post, drafts included, newest first; null until the migration has run. */
export async function loadPrompts() {
  await requireAdmin();
  return selectPrompts("all");
}

export async function loadPrompt(slug: string) {
  await requireAdmin();
  const { data, error } = await db().from("prompt_posts").select(COLUMNS).eq("slug", slug).maybeSingle();
  if (isMissing(error)) return null;
  if (error) throw new StoreError("Loading a prompt", error);
  return data ? toPost(data as unknown as PromptRow) : null;
}

/** Whether the database has the prompt tables yet. */
export async function promptsReady() {
  const { error } = await db().from("prompt_posts").select("slug").limit(0);
  if (isMissing(error)) return false;
  if (error) throw new StoreError("Checking for prompts", error);
  return true;
}

/** Links already used by posts other than `except`. */
export async function takenPromptSlugs(except: string | null) {
  await requireAdmin();
  const { data, error } = await db().from("prompt_posts").select("slug");
  if (isMissing(error)) return [];
  if (error) throw new StoreError("Loading prompt links", error);
  return (data as { slug: string }[]).map((r) => r.slug).filter((s) => s !== except);
}

export type PromptSaveFailure = "slug-taken" | "media-unavailable" | "not-found" | "not-set-up";

/** Creates or updates a post and its gallery in one transaction (see save_prompt). */
export async function savePromptRecord(post: PromptPost, originalSlug: string | null): Promise<{ slug: string } | { failure: PromptSaveFailure }> {
  await requireAdmin();
  const { data, error } = await db().rpc("save_prompt", { p_original_slug: originalSlug, p_prompt: toPromptRecord(post) });
  if (!error) return { slug: data as string };
  if (isMissing(error)) return { failure: "not-set-up" };
  if (error.code === "23505" && /prompt_posts_slug_key/.test(`${error.message} ${error.details}`)) return { failure: "slug-taken" };
  if (error.message === "media_unavailable") return { failure: "media-unavailable" };
  if (error.message === "prompt_not_found") return { failure: "not-found" };
  throw new StoreError("Saving a prompt", error);
}

/** Deletes a post (its gallery goes with it) and returns it as it was, to tidy away its uploads, or null if it wasn't there. */
export async function deletePromptRecord(slug: string) {
  const existing = await loadPrompt(slug);
  if (!existing) return null;
  const { error } = await db().from("prompt_posts").delete().eq("slug", slug);
  if (error) throw new StoreError("Deleting a prompt", error);
  return existing;
}

/** Moves a post between the live site and drafts. */
export async function setPromptPublished(slug: string, published: boolean) {
  await requireAdmin();
  const { error } = await db()
    .from("prompt_posts")
    .update({ status: published ? "published" : "draft" })
    .eq("slug", slug);
  if (error) throw new StoreError("Publishing a prompt", error);
}
