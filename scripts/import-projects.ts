/**
 * Imports projects into Supabase. Safe to run more than once: a project whose
 * link (slug) is already in the database is skipped, never overwritten, so it
 * can't duplicate records or replace anything you've edited since.
 *
 *   npm run import:projects                     content/projects.json (the old file storage), if it exists
 *   npm run import:projects -- --file my.json   any export in the same format (e.g. a saved cms/projects-*.json)
 *   npm run import:projects -- --starter        the sample projects the site came with, only into an empty table
 *   add --dry-run to see what would happen without changing anything
 *
 * Media that ships with the site (/projects/...) stays where it is. Old dashboard
 * uploads (/uploads/... files, or Vercel Blob addresses) are copied into
 * Cloudinary and tracked like any new upload.
 */
import "./load-env";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { destroyAsset, uploadProjectFile, type ResourceType } from "../src/lib/cloudinary";
import { db } from "../src/lib/db";
import { reserveUpload, type Purpose } from "../src/lib/media-store";
import { checkDraft, draftFrom } from "../src/lib/project-draft";
import { toRecord } from "../src/lib/project-record";
import { sampleProjects } from "../src/lib/projects";
import type { Project, ProjectMedia } from "../src/lib/types";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const starter = args.includes("--starter");
const fileArg = args.includes("--file") ? args[args.indexOf("--file") + 1] : undefined;
const DEFAULT_FILE = "content/projects.json";

const VIDEO = /\.(mp4|webm)(\?|$)/i;

/** Copies one old upload into Cloudinary and records it, returning its new address and id. */
async function rehost(src: string, purpose: Purpose): Promise<{ src: string; publicId: string; width: number; height: number }> {
  const resourceType: ResourceType = purpose === "media" && VIDEO.test(src) ? "video" : "image";
  let file: Blob | string;
  if (src.startsWith("/")) {
    const local = path.join(process.cwd(), "public", src);
    if (!existsSync(local)) throw new Error(`the file ${src} isn't in public/`);
    file = new Blob([readFileSync(local)]);
  } else {
    file = src; // Cloudinary fetches it
  }
  const publicId = await reserveUpload(resourceType, purpose);
  if (!publicId) throw new Error("too many unfinished uploads; run the clean-up first");
  try {
    const asset = await uploadProjectFile(file, resourceType, publicId);
    const { error } = await db()
      .from("media_assets")
      .update({ format: asset.format, bytes: asset.bytes, width: asset.width, height: asset.height, version: asset.version, secure_url: asset.secure_url })
      .eq("public_id", publicId);
    if (error) throw new Error(error.message);
    return { src: asset.secure_url, publicId, width: asset.width, height: asset.height };
  } catch (problem) {
    await destroyAsset(resourceType, "upload", publicId).catch(() => {});
    await db().from("media_assets").delete().eq("public_id", publicId);
    throw problem;
  }
}

/** Media under /projects/ (and other files shipped in public/) stays; dashboard uploads move to Cloudinary. */
const shipped = (src: string) => src.startsWith("/") && !src.startsWith("/uploads/") && existsSync(path.join(process.cwd(), "public", src));

async function moveMedia(media: ProjectMedia): Promise<ProjectMedia> {
  const main = shipped(media.src) ? null : await rehost(media.src, "media");
  const picture = main ? { src: main.src, publicId: main.publicId, width: main.width, height: main.height } : { src: media.src, width: media.width, height: media.height };
  if (media.type === "image") return { type: "image", alt: media.alt, ...picture };
  const cover = shipped(media.poster) ? null : await rehost(media.poster, "poster");
  return { type: "video", alt: media.alt, ...picture, poster: cover ? cover.src : media.poster, ...(cover && { posterPublicId: cover.publicId }) };
}

function readSource(): { label: string; projects: Project[] } | null {
  if (starter) return { label: "the starter projects", projects: sampleProjects };
  const file = fileArg ?? DEFAULT_FILE;
  if (!existsSync(file)) {
    if (fileArg) throw new Error(`There's no file at ${file}.`);
    return null;
  }
  const data: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(data)) throw new Error(`${file} should hold a list of projects.`);
  return { label: file, projects: data as Project[] };
}

async function main() {
  const source = readSource();
  if (!source) {
    console.log(`There's no ${DEFAULT_FILE} to import. Use --file <path> for another export, or --starter for the sample projects.`);
    return;
  }

  const { data, error } = await db().from("projects").select("slug,featured");
  if (error) throw new Error(`Couldn't read the projects table: ${error.message}. Has the migration been applied?`);
  const existing = data as { slug: string; featured: boolean }[];
  if (starter && existing.length) {
    console.log(`The projects table already has ${existing.length} project(s), so the starter projects weren't added. They only go into an empty table.`);
    return;
  }
  let pinned = existing.some((p) => p.featured);
  const slugs = new Set(existing.map((p) => p.slug));
  let imported = 0;
  let skipped = 0;

  console.log(`Importing ${source.projects.length} project(s) from ${source.label}${dryRun ? " (dry run: nothing will change)" : ""}`);
  for (const original of source.projects) {
    const name = original?.slug ?? "(no slug)";
    if (slugs.has(original?.slug)) {
      console.log(`  skip    ${name}: already in the database, left as it is`);
      skipped++;
      continue;
    }
    // the same rules the dashboard applies, before anything is uploaded
    const first = checkDraft(draftFrom(original), [...slugs]);
    const shapeOnly = first.errors && Object.keys(first.errors).every((field) => field === "media" || field === "poster");
    if (first.errors && !shapeOnly) {
      console.log(`  skip    ${name}: ${Object.values(first.errors).join(" ")}`);
      skipped++;
      continue;
    }
    if (dryRun) {
      console.log(`  would import ${name}${shipped(original.media.src) ? "" : " (copying its media to Cloudinary)"}`);
      imported++;
      slugs.add(original.slug);
      continue;
    }
    try {
      const media = await moveMedia(original.media);
      const checked = checkDraft(draftFrom({ ...original, media }), [...slugs]);
      if (checked.errors) throw new Error(Object.values(checked.errors).join(" "));
      // never unpin a project that's already in the database
      const project = { ...checked.project, featured: Boolean(checked.project.featured) && !pinned };
      const { error: saveError } = await db().rpc("save_project", { p_original_slug: null, p_project: toRecord(project) });
      if (saveError) throw new Error(saveError.message);
      pinned ||= Boolean(project.featured);
      slugs.add(project.slug);
      imported++;
      console.log(`  import  ${name}${project.draft ? " (draft)" : ""}`);
    } catch (problem) {
      skipped++;
      console.log(`  failed  ${name}: ${problem instanceof Error ? problem.message : problem}`);
    }
  }
  console.log(`${dryRun ? "Would import" : "Imported"} ${imported}, skipped ${skipped}.`);
}

main().catch((problem) => {
  console.error(problem instanceof Error ? problem.message : problem);
  process.exit(1);
});
