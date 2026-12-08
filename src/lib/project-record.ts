import type { Project } from "./types";

/**
 * A project as the save_project database function expects it. Shared by the
 * dashboard and the import script.
 */
export function toRecord(project: Project) {
  const { media } = project;
  return {
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    description: project.description,
    story: project.story ?? null,
    guide: project.guide ?? null,
    media_type: media.type,
    media_src: media.src,
    media_public_id: media.publicId ?? null,
    media_alt: media.alt,
    media_width: media.width,
    media_height: media.height,
    poster_src: media.type === "video" ? media.poster : null,
    poster_public_id: media.type === "video" ? (media.posterPublicId ?? null) : null,
    demo_url: project.demoUrl ?? null,
    github_url: project.githubUrl ?? null,
    tags: project.tags,
    made_on: project.date,
    prompt: project.prompt ?? null,
    status: project.draft ? "draft" : "published",
    featured: project.featured ?? false,
    attachments: (project.attachments ?? []).map((a) => ({ public_id: a.publicId, label: a.label, filename: a.filename, bytes: a.bytes, src: a.src })),
  };
}
