import type { MetadataRoute } from "next";
import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";
import { stillOf } from "@/lib/gallery";
import { getPrompts } from "@/lib/prompt-store";

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, prompts] = await Promise.all([getProjects(), getPrompts()]);
  // when anything on the home page and the projects list last changed
  const latest = projects.map((p) => p.updatedAt ?? p.date).sort().at(-1);
  const latestPrompt = [...prompts.map((p) => p.updatedAt ?? p.date), ...projects.filter((p) => p.prompt).map((p) => p.updatedAt ?? p.date)].sort().at(-1);
  return [
    { url: absoluteUrl("/"), lastModified: latest, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/projects"), lastModified: latest, changeFrequency: "weekly", priority: 0.9 },
    // the skills and prompts pages, once they list something
    ...(projects.some((p) => p.attachments?.some((a) => a.id)) ? [{ url: absoluteUrl("/skills"), lastModified: latest, changeFrequency: "weekly" as const, priority: 0.9 }] : []),
    ...(prompts.length || projects.some((p) => p.prompt) ? [{ url: absoluteUrl("/prompts"), lastModified: latestPrompt, changeFrequency: "weekly" as const, priority: 0.9 }] : []),
    // each prompt post, with every picture and video it made
    ...prompts.map((p) => ({
      url: absoluteUrl(`/prompts/${p.slug}`),
      lastModified: p.updatedAt ?? p.date,
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: p.gallery.map((g) => absoluteUrl(stillOf(g))),
      videos: p.gallery.flatMap((g) =>
        g.type === "video" ? [{ title: p.title, description: g.alt, thumbnail_loc: absoluteUrl(g.poster), content_loc: absoluteUrl(g.src) }] : []
      ),
    })),
    ...projects.map((p) => ({
      url: absoluteUrl(`/projects/${p.slug}`),
      lastModified: p.updatedAt ?? p.date,
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: [absoluteUrl(p.media.type === "video" ? p.media.poster : p.media.src)],
      videos:
        p.media.type === "video"
          ? [{ title: p.title, description: p.summary, thumbnail_loc: absoluteUrl(p.media.poster), content_loc: absoluteUrl(p.media.src) }]
          : undefined,
    })),
    { url: absoluteUrl("/about"), changeFrequency: "yearly", priority: 0.6 },
    { url: absoluteUrl("/memory"), changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/relax"), changeFrequency: "monthly", priority: 0.5, images: [absoluteUrl("/images/relax/night-meadow.webp")] },
  ];
}
