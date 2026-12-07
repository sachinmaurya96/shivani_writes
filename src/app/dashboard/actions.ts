"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSignedIn, signIn, signOut } from "@/lib/auth";
import { canSave, loadProjects, removeUnusedMedia, saveProjects } from "@/lib/content";
import { checkDraft, readDraft, type DraftErrors } from "@/lib/project-draft";
import type { Project } from "@/lib/types";

export type LoginState = { error: string } | undefined;
export type SaveState = { ok: true; slug: string } | { ok: false; errors: DraftErrors; message: string };

const READ_ONLY = "This copy of the site can't save. Connect Vercel Blob to your Vercel project, or edit on your computer and deploy.";

/** Every action checks the session itself: a hidden button is not a lock. */
async function guard() {
  if (!(await isSignedIn())) redirect("/dashboard/login");
  if (!canSave()) throw new Error(READ_ONLY);
}

/** Saves the new list, tidies away unused uploads, and refreshes every page (they all show projects). */
async function commit(before: Project[], after: Project[]) {
  await saveProjects(after);
  await removeUnusedMedia(before, after);
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  if (!(await signIn(String(form.get("password") ?? "")))) {
    // a pause after each wrong guess makes guessing slow
    await new Promise((r) => setTimeout(r, 800));
    return { error: "That password isn't right." };
  }
  redirect("/dashboard");
}

export async function logout() {
  await signOut();
  redirect("/dashboard/login");
}

/** Creates a project, or updates the one at `originalSlug`. */
export async function saveProject(input: unknown, originalSlug: string | null): Promise<SaveState> {
  if (!(await isSignedIn())) return { ok: false, errors: {}, message: "You were signed out. Sign in again in a new tab, then save here." };
  if (!canSave()) return { ok: false, errors: {}, message: READ_ONLY };
  const before = await loadProjects();
  const others = before.filter((p) => p.slug !== originalSlug);
  const checked = checkDraft(readDraft(input), others.map((p) => p.slug));
  if (checked.errors) return { ok: false, errors: checked.errors, message: "A few things need a look before this can be saved." };
  const { project } = checked;
  // only one project is pinned to the home page at a time
  const rest = project.featured ? others.map(({ featured, ...p }) => p) : others;
  try {
    await commit(before, [...rest, project]);
  } catch (error) {
    console.error("Saving a project failed", error);
    return { ok: false, errors: {}, message: "Saving didn't work. Wait a moment and try again." };
  }
  return { ok: true, slug: project.slug };
}

export async function deleteProject(slug: string) {
  await guard();
  const before = await loadProjects();
  await commit(before, before.filter((p) => p.slug !== slug));
  redirect("/dashboard?deleted=1");
}

/** Pins a project under "My latest work" on the home page, or unpins it. */
export async function togglePin(slug: string) {
  await guard();
  const before = await loadProjects();
  const pin = !before.find((p) => p.slug === slug)?.featured;
  await commit(
    before,
    before.map(({ featured, ...p }) => (pin && p.slug === slug ? { ...p, featured: true } : p))
  );
}

/** Moves a project between the live site and drafts. */
export async function setDraft(slug: string, draft: boolean) {
  await guard();
  const before = await loadProjects();
  await commit(
    before,
    before.map((p) => {
      if (p.slug !== slug) return p;
      const { draft: _, ...rest } = p;
      return draft ? { ...rest, draft: true } : rest;
    })
  );
}
