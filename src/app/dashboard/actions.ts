"use server";

import { revalidatePath, updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { endSession, isAdminRequest, passwordMatches, requireAdminRequest, startSession } from "@/lib/auth";
import {
  deleteProjectRecord,
  guideStored,
  guidesReady,
  loadProject,
  PROJECTS_TAG,
  saveProjectRecord,
  setFeatured,
  setPublished,
  takenSlugs,
} from "@/lib/content";
import { tidyUp } from "@/lib/maintenance";
import { galleryUploads, MediaProblem, removeUnusedUploads, resolveAttachments, resolveGallery, resolveMedia, uploadsOf } from "@/lib/media-store";
import { deleteMemory, isMemoryId, MEMORIES_TAG, reviewMemory } from "@/lib/memory-store";
import { checkDraft, readDraft, type DraftErrors } from "@/lib/project-draft";
import { checkPromptDraft, readPromptDraft, type PromptErrors } from "@/lib/prompt-draft";
import { deletePromptRecord, loadPrompt, PROMPTS_TAG, promptsReady, savePromptRecord, setPromptPublished, SETUP_NEEDED, takenPromptSlugs } from "@/lib/prompt-store";
import { LIMITS, withinLimits } from "@/lib/rate-limit";
import { isSameOrigin, visitorKey } from "@/lib/request";
import { checkTrack } from "@/lib/track-draft";
import { relaxTracks } from "@/lib/relax";
import { settingsReady, writeSetting } from "@/lib/settings";
import { isSeason } from "@/lib/season";
import { DEFAULT_SEASON_SETTING, SEASON_TAG } from "@/lib/site-season";
import { createTrack, deleteTrackRecord, isTrackId, setTrackHidden, TRACKS_TAG, updateTrackDetails, uploadedTrackId } from "@/lib/tracks";
import { uploadLimits } from "@/lib/uploads";

export type LoginState = { error: string } | undefined;
export type SaveState = { ok: true; slug: string } | { ok: false; errors: DraftErrors; message: string };
export type PromptSaveState = { ok: true; slug: string } | { ok: false; errors: PromptErrors; message: string };

const SIGNED_OUT = "You were signed out. Sign in again in a new tab, then save here.";
const NEEDS_A_LOOK = "A few things need a look before this can be saved.";
const GUIDE_NOT_READY = "The database isn't ready for guides yet: run all of supabase/migrations/20261209120000_skill_guide.sql in Supabase, then save again.";
const isSlug = (slug: unknown): slug is string => typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;

/** Every page shows projects (the home page, the list, each project, the sitemap), so they all refresh. */
function refreshProjects() {
  updateTag(PROJECTS_TAG);
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  revalidatePath("/feed.xml");
}

/** Prompt posts show on their own pages, the prompts list, the sitemap, the feed and llms.txt. */
function refreshPrompts() {
  updateTag(PROMPTS_TAG);
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  revalidatePath("/feed.xml");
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

/** The dashboard's season switch changes the default for the entire website. */
export async function saveDefaultSeason(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await isAdminRequest())) return { ok: false, error: SIGNED_OUT };
  if (!isSeason(input)) return { ok: false, error: "Choose Sakura spring, Autumn or Winter." };
  try {
    if (!(await settingsReady())) return { ok: false, error: "One setup step first: run supabase/migrations/20261210120000_site_settings.sql in Supabase." };
    await writeSetting(DEFAULT_SEASON_SETTING, input);
  } catch (problem) {
    console.error("Saving the default season failed.", problem instanceof Error ? problem.message : problem);
    return { ok: false, error: "The season didn't save. Please try again." };
  }
  updateTag(SEASON_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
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
    if (project.guide && !(await guidesReady())) {
      return { ok: false, errors: { guide: GUIDE_NOT_READY }, message: NEEDS_A_LOOK };
    }
    try {
      const limits = await uploadLimits();
      project = {
        ...project,
        media: await resolveMedia(project.media, existing?.media ?? null, limits),
        attachments: await resolveAttachments(project.attachments ?? [], limits),
      };
    } catch (problem) {
      if (!(problem instanceof MediaProblem)) throw problem;
      const field = problem.field === "audio" ? "media" : problem.field;
      const text = field === "attachments" ? "One of the ZIP files didn't come through properly. Remove it and upload it again." : "That file didn't come through properly. Upload it again.";
      return { ok: false, errors: { [field]: text }, message: NEEDS_A_LOOK };
    }

    const saved = await saveProjectRecord(project, originalSlug);
    if ("failure" in saved) {
      if (saved.failure === "slug-taken") return { ok: false, errors: { slug: "Another project already uses this link." }, message: NEEDS_A_LOOK };
      if (saved.failure === "media-unavailable") return { ok: false, errors: { media: "A file didn't come through properly. Upload it again." }, message: NEEDS_A_LOOK };
      return { ok: false, errors: {}, message: "This project no longer exists. It may have been deleted in another tab." };
    }

    if (project.guide && !(await guideStored(saved.slug))) {
      refreshProjects();
      return { ok: false, errors: { guide: GUIDE_NOT_READY }, message: "Everything else was saved, but not the guide." };
    }

    const kept = uploadsOf(project);
    tidyAfter(existing ? uploadsOf(existing).filter((id) => !kept.includes(id)) : []);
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
    tidyAfter(uploadsOf(removed));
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

/* AI prompt posts */

/** Creates a prompt post, or updates the one at `originalSlug`. */
export async function savePrompt(input: unknown, originalSlug: string | null): Promise<PromptSaveState> {
  if (!(await isAdminRequest())) return { ok: false, errors: {}, message: SIGNED_OUT };
  if (originalSlug !== null && !isSlug(originalSlug)) return { ok: false, errors: {}, message: "This prompt couldn't be found." };

  try {
    if (!(await promptsReady())) return { ok: false, errors: {}, message: SETUP_NEEDED };
    const existing = originalSlug ? await loadPrompt(originalSlug) : null;
    if (originalSlug && !existing) return { ok: false, errors: {}, message: "This prompt no longer exists. It may have been deleted in another tab." };
    const checked = checkPromptDraft(readPromptDraft(input), await takenPromptSlugs(originalSlug));
    if (checked.errors) return { ok: false, errors: checked.errors, message: NEEDS_A_LOOK };

    let { post } = checked;
    try {
      post = { ...post, gallery: await resolveGallery(post.gallery, await uploadLimits()) };
    } catch (problem) {
      if (!(problem instanceof MediaProblem)) throw problem;
      return { ok: false, errors: { gallery: "One of the pictures or videos didn't come through properly. Remove it and upload it again." }, message: NEEDS_A_LOOK };
    }

    const saved = await savePromptRecord(post, originalSlug);
    if ("failure" in saved) {
      if (saved.failure === "slug-taken") return { ok: false, errors: { slug: "Another prompt already uses this link." }, message: NEEDS_A_LOOK };
      if (saved.failure === "media-unavailable") return { ok: false, errors: { gallery: "A file didn't come through properly. Upload it again." }, message: NEEDS_A_LOOK };
      if (saved.failure === "not-set-up") return { ok: false, errors: {}, message: SETUP_NEEDED };
      return { ok: false, errors: {}, message: "This prompt no longer exists. It may have been deleted in another tab." };
    }

    const kept = galleryUploads(post.gallery);
    tidyAfter(existing ? galleryUploads(existing.gallery).filter((id) => !kept.includes(id)) : []);
    refreshPrompts();
    return { ok: true, slug: saved.slug };
  } catch (problem) {
    console.error("Saving a prompt failed.", problem instanceof Error ? problem.message : problem);
    return { ok: false, errors: {}, message: "Saving didn't work. Wait a moment and try again." };
  }
}

export async function deletePrompt(slug: string) {
  await requireAdminRequest();
  if (!isSlug(slug)) return;
  const removed = await deletePromptRecord(slug);
  if (removed) {
    tidyAfter(galleryUploads(removed.gallery));
    refreshPrompts();
  }
  redirect("/dashboard/prompts?deleted=1");
}

/** Moves a prompt post between the live site and drafts. */
export async function setPromptDraft(slug: string, draft: boolean) {
  await requireAdminRequest();
  if (!isSlug(slug)) return;
  await setPromptPublished(slug, !draft);
  refreshPrompts();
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

/* Relaxation music */

export type TrackState = { ok: true } | { ok: false; error: string };

function refreshTracks() {
  updateTag(TRACKS_TAG);
  revalidatePath("/relax");
}

/** Adds an uploaded audio file to the relaxation room. */
export async function addTrack(publicId: unknown, input: unknown): Promise<TrackState> {
  if (!(await isAdminRequest())) return { ok: false, error: SIGNED_OUT };
  if (typeof publicId !== "string") return { ok: false, error: "Upload the audio first." };
  const checked = checkTrack(input);
  if (!checked.details) return { ok: false, error: checked.error };
  try {
    const id = await createTrack(publicId, checked.details, await uploadLimits());
    if (!id) return { ok: false, error: "That upload has expired. Choose the file again." };
  } catch (problem) {
    if (problem instanceof MediaProblem) return { ok: false, error: "That file isn't audio Cloudinary can play. Try an MP3, M4A, WAV, OGG, AAC or FLAC file." };
    console.error("Adding a track failed.", problem instanceof Error ? problem.message : problem);
    return { ok: false, error: "Saving didn't work. Wait a moment and try again." };
  }
  refreshTracks();
  tidyAfter();
  return { ok: true };
}

export async function updateTrack(id: unknown, input: unknown): Promise<TrackState> {
  if (!(await isAdminRequest())) return { ok: false, error: SIGNED_OUT };
  if (!isTrackId(id)) return { ok: false, error: "That track couldn't be found." };
  const checked = checkTrack(input);
  if (!checked.details) return { ok: false, error: checked.error };
  try {
    if (!(await updateTrackDetails(id, checked.details))) return { ok: false, error: "That track no longer exists." };
  } catch (problem) {
    console.error("Updating a track failed.", problem instanceof Error ? problem.message : problem);
    return { ok: false, error: "Saving didn't work. Wait a moment and try again." };
  }
  refreshTracks();
  return { ok: true };
}

/** Deletes a track; its audio file goes once nothing uses it. */
export async function removeTrack(id: string) {
  await requireAdminRequest();
  if (!isTrackId(id)) return;
  const upload = await deleteTrackRecord(id);
  tidyAfter(upload ? [upload] : []);
  refreshTracks();
}

/** Shows or hides a track in the relaxation room: `id` is a built-in track's id, or an uploaded track's. */
export async function showTrack(id: string, show: boolean): Promise<TrackState> {
  if (!(await isAdminRequest())) return { ok: false, error: SIGNED_OUT };
  const roomId = relaxTracks.some((t) => t.id === id) ? id : isTrackId(id) ? uploadedTrackId(id) : null;
  if (!roomId) return { ok: false, error: "That track couldn't be found." };
  try {
    if (!(await settingsReady())) return { ok: false, error: "One setup step first: run supabase/migrations/20261210120000_site_settings.sql in Supabase." };
    await setTrackHidden(roomId, !show);
  } catch (problem) {
    console.error("Showing or hiding a track failed.", problem instanceof Error ? problem.message : problem);
    return { ok: false, error: "That didn't save. Wait a moment and try again." };
  }
  refreshTracks();
  return { ok: true };
}
