import type { MetadataRoute } from "next";
import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const projects = await getProjects();
  // when anything on the home page and the projects list last changed
  const latest = projects.map((p) => p.updatedAt ?? p.date).sort().at(-1);
  return [
    { url: absoluteUrl("/"), lastModified: latest, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/projects"), lastModified: latest, changeFrequency: "weekly", priority: 0.9 },
    // the skills and prompts pages, once they list something
    ...(projects.some((p) => p.attachments?.some((a) => a.id)) ? [{ url: absoluteUrl("/skills"), lastModified: latest, changeFrequency: "weekly" as const, priority: 0.9 }] : []),
    ...(projects.some((p) => p.prompt) ? [{ url: absoluteUrl("/prompts"), lastModified: latest, changeFrequency: "weekly" as const, priority: 0.8 }] : []),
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
