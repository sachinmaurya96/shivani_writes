import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { PromptCards, promptCardOf, projectPromptCardOf } from "@/components/PromptCards";
import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";
import { promptCover, stillOf } from "@/lib/gallery";
import { getPrompts } from "@/lib/prompt-store";
import { breadcrumbs, collectionMetadata, DEFAULT_SHARE_IMAGE, pageMetadata, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site } from "@/lib/site";

export const revalidate = 60;

const title = "AI Prompts to Copy, With What They Made";
const description =
  "Copy-ready AI prompts for pictures, videos and creative code, each shown with what it made: the full prompt word for word, the results and how to make it your own.";

async function lists() {
  const [posts, projects] = await Promise.all([getPrompts(), getProjects()]);
  return { posts, projects: projects.filter((p) => p.prompt) };
}

export async function generateMetadata(): Promise<Metadata> {
  const { posts, projects } = await lists();
  const [newest] = posts;
  // shared with the newest prompt's first picture, or the newest project's
  if (!newest) return collectionMetadata({ title, description, path: "/prompts", projects });
  const cover = promptCover(newest);
  return pageMetadata({
    title,
    socialTitle: `${title} · ${site.name}`,
    description,
    path: "/prompts",
    image: cover ? { url: stillOf(cover), width: cover.width, height: cover.height, alt: cover.alt } : DEFAULT_SHARE_IMAGE,
  });
}

export default async function PromptsPage() {
  const { posts, projects } = await lists();
  const listed = [
    ...posts.map((p) => ({ name: p.title, url: absoluteUrl(`/prompts/${p.slug}`) })),
    ...projects.map((p) => ({ name: p.title, url: absoluteUrl(`/projects/${p.slug}`) })),
  ];

  return (
    <div className="page page--top projects-page prompts-page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: `AI prompts · ${site.name}`,
              description,
              url: absoluteUrl("/prompts"),
              inLanguage: "en",
              isPartOf: { "@id": WEBSITE_ID },
              author: { "@type": "Person", "@id": PERSON_ID, name: site.name, url: site.url },
              mainEntity: {
                "@type": "ItemList",
                numberOfItems: listed.length,
                itemListElement: listed.map((item, i) => ({ "@type": "ListItem", position: i + 1, ...item })),
              },
            },
            breadcrumbs([{ name: "AI prompts", path: "/prompts" }]),
          ],
        }}
      />
      <header className="garden-head">
        <p className="garden-head__eyebrow">the words behind the work</p>
        <h1 className="garden-head__title">
          <em>AI prompts</em> you can copy
        </h1>
        <p className="garden-head__lede">
          Each one comes with what it made, so you can see before you try. Open a prompt to look through the pictures and videos up close, then copy it word for word and make it your
          own.
        </p>
      </header>

      {posts.length > 0 && (
        <section className="prompt-section" aria-label="AI prompts">
          <PromptCards cards={posts.map(promptCardOf)} />
        </section>
      )}

      {projects.length > 0 && (
        <section className="prompt-section" aria-labelledby="from-projects">
          <h2 id="from-projects" className="prompt-section__title">
            Prompts behind <em>the projects</em>
          </h2>
          <p className="prompt-section__lede">The exact prompts that built these, each beside its live demo and the story of how it came together.</p>
          <PromptCards cards={projects.map(projectPromptCardOf)} level={3} />
        </section>
      )}

      {!posts.length && !projects.length && <p className="garden-head__lede collection__empty">The first prompts are on their way.</p>}
    </div>
  );
}
