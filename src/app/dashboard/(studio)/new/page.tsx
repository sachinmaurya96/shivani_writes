import type { Metadata } from "next";
import { ProjectEditor } from "@/components/studio/ProjectEditor";
import { requireAdmin } from "@/lib/auth";
import { loadProjects, tagsInUse } from "@/lib/content";
import { draftFrom } from "@/lib/project-draft";
import { site } from "@/lib/site";
import { uploadLimits } from "@/lib/uploads";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireAdmin();
  const [projects, limits] = await Promise.all([loadProjects(), uploadLimits()]);
  return (
    <ProjectEditor
      initial={draftFrom()}
      originalSlug={null}
      taken={projects.map((p) => p.slug)}
      tags={tagsInUse(projects)}
      limits={limits}
      siteName={site.name}
      siteHost={new URL(site.url).host}
    />
  );
}
