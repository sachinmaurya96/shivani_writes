import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectEditor } from "@/components/studio/ProjectEditor";
import { requireAdmin } from "@/lib/auth";
import { loadProjects, tagsInUse } from "@/lib/content";
import { draftFrom } from "@/lib/project-draft";
import { site } from "@/lib/site";
import { uploadLimits } from "@/lib/uploads";

// a fixed title, so nothing about a project shows before you've signed in
export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  const { slug } = await params;
  const [projects, limits] = await Promise.all([loadProjects(), uploadLimits()]);
  const project = projects.find((p) => p.slug === slug);
  if (!project) notFound();
  return (
    <ProjectEditor
      key={slug}
      initial={draftFrom(project)}
      originalSlug={slug}
      taken={projects.filter((p) => p.slug !== slug).map((p) => p.slug)}
      tags={tagsInUse(projects)}
      limits={limits}
      siteName={site.name}
      siteHost={new URL(site.url).host}
    />
  );
}
