import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ProjectExplorer } from "@/components/ProjectExplorer";
import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";
import { breadcrumbs, DEFAULT_SHARE_IMAGE, pageMetadata, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site } from "@/lib/site";

export const revalidate = 3600;

const description = "Projects I have built with AI: living scenes, playful tools and interactive experiments, each with a live demo, its code and the prompt that made it.";

export async function generateMetadata(): Promise<Metadata> {
  const [newest] = await getProjects();
  const cover = newest && (newest.media.type === "video" ? newest.media.poster : newest.media.src);
  return pageMetadata({
    title: "Projects",
    socialTitle: `Projects · ${site.name}`,
    description,
    path: "/projects",
    image: cover ? { url: cover, width: newest.media.width, height: newest.media.height, alt: newest.media.alt } : DEFAULT_SHARE_IMAGE,
  });
}

export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <div className="page page--top projects-page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: `Projects · ${site.name}`,
              description,
              url: absoluteUrl("/projects"),
              inLanguage: "en",
              isPartOf: { "@id": WEBSITE_ID },
              author: { "@type": "Person", "@id": PERSON_ID, name: site.name, url: site.url },
              mainEntity: {
                "@type": "ItemList",
                numberOfItems: projects.length,
                itemListElement: projects.map((p, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  name: p.title,
                  url: absoluteUrl(`/projects/${p.slug}`),
                })),
              },
            },
            breadcrumbs([{ name: "Projects", path: "/projects" }]),
          ],
        }}
      />
      <header className="garden-head">
        <p className="garden-head__eyebrow">everything I&apos;ve made, in the order it bloomed</p>
        <h1 className="garden-head__title">
          All my <em>projects</em>
        </h1>
        <p className="garden-head__lede">
          Living scenes, playful tools and tiny experiments, all made with AI. The newest blossoms are at the top.
        </p>
      </header>
      <ProjectExplorer projects={projects} />
    </div>
  );
}
