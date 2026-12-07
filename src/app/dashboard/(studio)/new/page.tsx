import type { Metadata } from "next";
import { ProjectEditor } from "@/components/studio/ProjectEditor";
import { requireAdmin } from "@/lib/auth";
import { canSave, loadProjects, storage, tagsInUse } from "@/lib/content";
import { draftFrom } from "@/lib/project-draft";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireAdmin();
  const projects = await loadProjects();
  return (
    <ProjectEditor
      initial={draftFrom()}
      originalSlug={null}
      taken={projects.map((p) => p.slug)}
      tags={tagsInUse(projects)}
      storage={storage()}
      canSave={canSave()}
      siteName={site.name}
      siteHost={new URL(site.url).host}
    />
  );
}
