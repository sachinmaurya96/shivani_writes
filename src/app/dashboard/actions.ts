"use server";

import { revalidatePath, updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { endSession, isAdminRequest, passwordMatches, requireAdminRequest, startSession } from "@/lib/auth";
import {
  deleteProjectRecord,
  loadProject,
  PROJECTS_TAG,
  saveProjectRecord,
  setFeatured,
  setPublished,
  takenSlugs,
} from "@/lib/content";
import { tidyUp } from "@/lib/maintenance";
import { MediaProblem, removeUnusedUploads, resolveMedia, uploadsOf } from "@/lib/media-store";
import { deleteMemory, isMemoryId, MEMORIES_TAG, reviewMemory } from "@/lib/memory-store";
import { checkDraft, readDraft, type DraftErrors } from "@/lib/project-draft";
import { LIMITS, withinLimits } from "@/lib/rate-limit";
import { isSameOrigin, visitorKey } from "@/lib/request";
import { uploadLimits } from "@/lib/uploads";

export type LoginState = { error: string } | undefined;
export type SaveState = { ok: true; slug: string } | { ok: false; errors: DraftErrors; message: string };

const SIGNED_OUT = "You were signed out. Sign in again in a new tab, then save here.";
const NEEDS_A_LOOK = "A few things need a look before this can be saved.";
const isSlug = (slug: unknown): slug is string => typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;

/** Every page shows projects (the home page, the list, each project, the sitemap), so they all refresh. */
function refreshProjects() {
  updateTag(PROJECTS_TAG);
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

function refreshWall() {
  updateTag(MEMORIES_TAG);
  revalidatePath("/memory");
}

/** Deletes uploads a change released, then tidies up anything older, after the response is sent. */
function tidyAfter(released: string[] = []) {
  after(async () => {
    await removeUnusedUploads(released).catch((problem) => console.error("Released uploads couldn't be deleted yet.", problem instanceof Error ? problem.message : problem));
    await tidyUp();
  });
}

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const request = await headers();
  if (!isSameOrigin(request)) return { error: "Sign in from the dashboard's own page." };
  try {
    if (!(await withinLimits([LIMITS.login, visitorKey(request)], [LIMITS.loginOverall]))) {
      return { error: "Too many tries. Wait 15 minutes, then try again." };
    }
  } catch (problem) {
    console.error("Sign-in couldn't check its limits.", problem instanceof Error ? problem.message : problem);
    return { error: "Signing in isn't available right now. Try again in a few minutes." };
  }
  const password = form.get("password");
  if (typeof password !== "string" || password.length > 256 || !passwordMatches(password)) {
    // a pause after each wrong guess makes guessing slow
    await new Promise((r) => setTimeout(r, 800));
    return { error: "That password isn't right." };
  }
  await startSession();
  redirect("/dashboard");
}

export async function logout() {
  await endSession();
  redirect("/dashboard/login");
}

/** Creates a project, or updates the one at `originalSlug`. */
export async function saveProject(input: unknown, originalSlug: string | null): Promise<SaveState> {
  if (!(await isAdminRequest())) return { ok: false, errors: {}, message: SIGNED_OUT };
  if (originalSlug !== null && !isSlug(originalSlug)) return { ok: false, errors: {}, message: "This project couldn't be found." };

  try {
    const existing = originalSlug ? await loadProject(originalSlug) : null;
    if (originalSlug && !existing) return { ok: false, errors: {}, message: "This project no longer exists. It may have been deleted in another tab." };
    const checked = checkDraft(readDraft(input), await takenSlugs(originalSlug));
    if (checked.errors) return { ok: false, errors: checked.errors, message: NEEDS_A_LOOK };

    let { project } = checked;
    try {
      project = { ...project, media: await resolveMedia(project.media, existing?.media ?? null, await uploadLimits()) };
    } catch (problem) {
      if (!(problem instanceof MediaProblem)) throw problem;
      return { ok: false, errors: { [problem.field]: "That file didn't come through properly. Upload it again." }, message: NEEDS_A_LOOK };
    }

    const saved = await saveProjectRecord(project, originalSlug);
    if ("failure" in saved) {
      if (saved.failure === "slug-taken") return { ok: false, errors: { slug: "Another project already uses this link." }, message: NEEDS_A_LOOK };
      if (saved.failure === "media-unavailable") return { ok: false, errors: { media: "That file didn't come through properly. Upload it again." }, message: NEEDS_A_LOOK };
      return { ok: false, errors: {}, message: "This project no longer exists. It may have been deleted in another tab." };
    }

    const kept = uploadsOf(project.media);
    tidyAfter(existing ? uploadsOf(existing.media).filter((id) => !kept.includes(id)) : []);
    refreshProjects();
    return { ok: true, slug: saved.slug };
  } catch (problem) {
    console.error("Saving a project failed.", problem instanceof Error ? problem.message : problem);
    return { ok: false, errors: {}, message: "Saving didn't work. Wait a moment and try again." };
  }
}

export async function deleteProject(slug: string) {
  await requireAdminRequest();
  if (!isSlug(slug)) return;
  const removed = await deleteProjectRecord(slug);
  if (removed) {
    tidyAfter(uploadsOf(removed.media));
    refreshProjects();
  }
  redirect("/dashboard?deleted=1");
}

/** Pins a project under "My latest work" on the home page, or unpins it. */
export async function togglePin(slug: string, pinned: boolean) {
  await requireAdminRequest();
  if (!isSlug(slug)) return;
  await setFeatured(slug, !pinned);
  refreshProjects();
}

/** Moves a project between the live site and drafts. */
export async function setDraft(slug: string, draft: boolean) {
  await requireAdminRequest();
  if (!isSlug(slug)) return;
  await setPublished(slug, !draft);
  refreshProjects();
}

/* The memory wall */

// each refreshes the wall and the review list, whichever way it went

export async function approveMemory(id: string) {
  await requireAdminRequest();
  if (!isMemoryId(id)) return;
  await reviewMemory(id, "approved");
  refreshWall();
  tidyAfter();
}

export async function rejectMemory(id: string) {
  await requireAdminRequest();
  if (!isMemoryId(id)) return;
  await reviewMemory(id, "rejected");
  refreshWall();
}

export async function removeMemory(id: string) {
  await requireAdminRequest();
  if (!isMemoryId(id)) return;
  await deleteMemory(id);
  refreshWall();
}
