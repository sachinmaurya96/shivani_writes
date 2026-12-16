import { JsonLd } from "./JsonLd";
import { ProjectExplorer } from "./ProjectExplorer";
import { absoluteUrl } from "@/lib/format";
import { breadcrumbs, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site } from "@/lib/site";
import type { Project } from "@/lib/types";

interface Props {
  /** In the breadcrumb trail and structured data, e.g. "Claude skills" */
  name: string;
  description: string;
  path: string;
  eyebrow: string;
  title: React.ReactNode;
  lede: React.ReactNode;
  projects: Project[];
  kind?: "projects" | "skills";
  /** Said when the list is empty */
  empty: string;
}

/** A page listing some of the projects (all of them, the ones with skills, the ones with prompts), with what search engines need to know about it. */
export function ProjectCollection({ name, description, path, eyebrow, title, lede, projects, empty, kind = "projects" }: Props) {
  return (
    <div className="page page--top projects-page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: `${name} · ${site.name}`,
              description,
              url: absoluteUrl(path),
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
            breadcrumbs([{ name, path }]),
          ],
        }}
      />
      <header className="garden-head">
        <p className="garden-head__eyebrow">{eyebrow}</p>
        <h1 className="garden-head__title">{title}</h1>
        <p className="garden-head__lede">{lede}</p>
      </header>
      {projects.length ? <ProjectExplorer projects={projects} kind={kind} /> : <p className="garden-head__lede collection__empty">{empty}</p>}
    </div>
  );
}
