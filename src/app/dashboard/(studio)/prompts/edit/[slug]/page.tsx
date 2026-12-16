import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PromptEditor } from "@/components/studio/PromptEditor";
import { requireAdmin } from "@/lib/auth";
import { loadProjects, tagsInUse } from "@/lib/content";
import { promptDraftFrom } from "@/lib/prompt-draft";
import { loadPrompts } from "@/lib/prompt-store";
import { site } from "@/lib/site";
import { uploadLimits } from "@/lib/uploads";

// a fixed title, so nothing about a post shows before you've signed in
export const metadata: Metadata = { title: "Edit prompt" };

export default async function EditPromptPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  const { slug } = await params;
  const [posts, projects, limits] = await Promise.all([loadPrompts(), loadProjects(), uploadLimits()]);
  const post = posts?.find((p) => p.slug === slug);
  if (!post) notFound();
  return (
    <PromptEditor
      key={slug}
      initial={promptDraftFrom(post)}
      originalSlug={slug}
      taken={(posts ?? []).filter((p) => p.slug !== slug).map((p) => p.slug)}
      tags={tagsInUse([...(posts ?? []), ...projects])}
      limits={limits}
      siteName={site.name}
      siteHost={new URL(site.url).host}
    />
  );
}
