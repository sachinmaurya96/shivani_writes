import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";
import { FEED } from "@/lib/seo";
import { site } from "@/lib/site";

// refreshed the moment a project changes in the dashboard; hourly as a safety net
export const revalidate = 3600;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const rfc822 = (date: string) => new Date(date).toUTCString();
const imageType = (src: string) => ({ webp: "image/webp", png: "image/png", gif: "image/gif", avif: "image/avif" })[src.split("?")[0].split(".").pop()?.toLowerCase() ?? ""] ?? "image/jpeg";

/** An RSS feed of published projects, newest first, for feed readers and search engines. */
export async function GET() {
  const projects = await getProjects();
  const items = projects.map((p) => {
    const url = absoluteUrl(`/projects/${p.slug}`);
    const cover = absoluteUrl(p.media.type === "video" ? p.media.poster : p.media.src);
    return `    <item>
      <title>${escape(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${rfc822(p.date)}</pubDate>
      <description>${escape(p.summary)}</description>
${p.tags.map((t) => `      <category>${escape(t)}</category>`).join("\n")}
      <enclosure url="${escape(cover)}" length="0" type="${imageType(cover)}" />
    </item>`;
  });
  const updated = projects.map((p) => p.updatedAt ?? p.date).sort().at(-1);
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
