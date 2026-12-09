import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";
import { site } from "@/lib/site";

// refreshed the moment a project changes in the dashboard; every minute as a safety net
export const revalidate = 60;

/**
 * /llms.txt: a plain summary of the site for AI assistants and AI search
 * (see llmstxt.org): what it is, its main pages, and every published project
 * with what it offers.
 */
export async function GET() {
  const projects = await getProjects();
  const offers = (p: (typeof projects)[number]) =>
    [p.demoUrl && "live demo", (p.attachments ?? []).some((a) => a.id) && "free Claude skill (ZIP)", p.prompt && "AI prompt"].filter(Boolean).join(", ");
  const text = `# ${site.name}

> ${site.description}

Each project page has a write-up of how it was made, and often a live demo, a free Claude skill to download (with a guide and example prompts) and the AI prompt that built it.

## Pages

- [Projects](${absoluteUrl("/projects")}): every project, newest first
- [Free Claude skills](${absoluteUrl("/skills")}): projects with a Claude skill to download
- [AI prompts](${absoluteUrl("/prompts")}): projects that share the prompt behind them
- [About](${absoluteUrl("/about")}): who makes these and how

## Projects

${projects.map((p) => `- [${p.title}](${absoluteUrl(`/projects/${p.slug}`)}): ${p.summary}${offers(p) ? ` Includes: ${offers(p)}.` : ""}`).join("\n")}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
