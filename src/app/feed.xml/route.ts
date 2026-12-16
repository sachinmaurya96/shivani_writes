import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";
import { promptCover, stillOf } from "@/lib/gallery";
import { getPrompts } from "@/lib/prompt-store";
import { FEED } from "@/lib/seo";
import { site } from "@/lib/site";

// refreshed the moment a project changes in the dashboard; hourly as a safety net
export const revalidate = 60;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const rfc822 = (date: string) => new Date(date).toUTCString();
const imageType = (src: string) => ({ webp: "image/webp", png: "image/png", gif: "image/gif", avif: "image/avif" })[src.split("?")[0].split(".").pop()?.toLowerCase() ?? ""] ?? "image/jpeg";

const item = (entry: { url: string; title: string; date: string; text: string; tags: string[]; cover: string }) => `    <item>
      <title>${escape(entry.title)}</title>
      <link>${entry.url}</link>
      <guid isPermaLink="true">${entry.url}</guid>
      <pubDate>${rfc822(entry.date)}</pubDate>
      <description>${escape(entry.text)}</description>
${entry.tags.map((t) => `      <category>${escape(t)}</category>`).join("\n")}
      <enclosure url="${escape(entry.cover)}" length="0" type="${imageType(entry.cover)}" />
    </item>`;

/** An RSS feed of published projects and AI prompts, newest first, for feed readers and search engines. */
export async function GET() {
  const [projects, prompts] = await Promise.all([getProjects(), getPrompts()]);
  const entries = [
    ...projects.map((p) => ({
      url: absoluteUrl(`/projects/${p.slug}`),
      title: p.title,
      date: p.date,
      text: p.summary,
      tags: p.tags,
      cover: absoluteUrl(p.media.type === "video" ? p.media.poster : p.media.src),
      updated: p.updatedAt ?? p.date,
    })),
    ...prompts.map((p) => ({
      url: absoluteUrl(`/prompts/${p.slug}`),
      title: p.title,
      date: p.date,
      text: p.subtitle,
      tags: p.tags,
      cover: absoluteUrl(stillOf(promptCover(p))),
      updated: p.updatedAt ?? p.date,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const items = entries.map(item);
  const updated = entries.map((e) => e.updated).sort().at(-1);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escape(FEED.title)}</title>
    <link>${site.url}</link>
    <description>${escape(site.description)}</description>
    <language>en</language>
    <atom:link href="${absoluteUrl(FEED.url)}" rel="self" type="application/rss+xml" />
${updated ? `    <lastBuildDate>${rfc822(updated)}</lastBuildDate>\n` : ""}${items.join("\n")}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
