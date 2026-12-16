import type { Metadata } from "next";
import { PromptEditor } from "@/components/studio/PromptEditor";
import { requireAdmin } from "@/lib/auth";
import { loadProjects, tagsInUse } from "@/lib/content";
import { promptDraftFrom } from "@/lib/prompt-draft";
import { loadPrompts } from "@/lib/prompt-store";
import { site } from "@/lib/site";
import { uploadLimits } from "@/lib/uploads";

export const metadata: Metadata = { title: "New prompt" };

export default async function NewPromptPage() {
  await requireAdmin();
  const [posts, projects, limits] = await Promise.all([loadPrompts(), loadProjects(), uploadLimits()]);
  return (
    <PromptEditor
      initial={promptDraftFrom()}
      originalSlug={null}
      taken={(posts ?? []).map((p) => p.slug)}
      tags={tagsInUse([...(posts ?? []), ...projects])}
      limits={limits}
      siteName={site.name}
      siteHost={new URL(site.url).host}
    />
  );
}
