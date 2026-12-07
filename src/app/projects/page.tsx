import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ProjectExplorer } from "@/components/ProjectExplorer";
import { getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/format";
import { site } from "@/lib/site";

export const revalidate = 3600;

const description = `Projects ${site.name} has built with AI: living scenes, playful tools and interactive experiments, each with a live demo, its code and the prompt that made it.`;

export async function generateMetadata(): Promise<Metadata> {
  const [newest] = await getProjects();
  const cover = newest && (newest.media.type === "video" ? newest.media.poster : newest.media.src);
  return {
    title: "Projects",
    description,
    alternates: { canonical: "/projects" },
    openGraph: {
      type: "website",
      url: "/projects",
      siteName: site.name,
      title: `Projects · ${site.name}`,
      description,
      images: cover ? [{ url: cover, width: newest.media.width, height: newest.media.height, alt: newest.media.alt }] : undefined,
    },
    twitter: { card: "summary_large_image", title: `Projects · ${site.name}`, description, images: cover ? [cover] : undefined },
  };
}

export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <div className="page page--top projects-page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: `Projects · ${site.name}`,
          description,
          url: absoluteUrl("/projects"),
          author: { "@type": "Person", name: site.name, url: site.url },
          mainEntity: {
            "@type": "ItemList",
            itemListElement: projects.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: p.title,
              url: absoluteUrl(`/projects/${p.slug}`),
            })),
          },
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
