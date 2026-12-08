import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { ProjectFrame } from "@/components/ProjectFrame";
import { ProjectLinks } from "@/components/ProjectLinks";
import { ProjectDownloads } from "@/components/ProjectDownloads";
import { ProjectStory } from "@/components/ProjectStory";
import { PromptCard } from "@/components/PromptCard";
import { ReadingProgress } from "@/components/ReadingProgress";
import { ShareButton } from "@/components/ShareButton";
import { getProject, getProjects } from "@/lib/content";
import { absoluteUrl, formatDate } from "@/lib/format";
import { breadcrumbs, pageMetadata, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site } from "@/lib/site";
import type { Project } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

const coverOf = (p: Project) => (p.media.type === "video" ? p.media.poster : p.media.src);
const videoType = (src: string) => (src.toLowerCase().split("?")[0].endsWith(".webm") ? "video/webm" : "video/mp4");

// refreshed the moment a project changes in the dashboard; hourly as a safety net
export const revalidate = 3600;

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) return { title: "Not found" };
  const { media } = project;
  return {
    ...pageMetadata({
      title: project.title,
      description: project.summary,
      path: `/projects/${project.slug}`,
      image: { url: coverOf(project), width: media.width, height: media.height, alt: media.alt },
      type: "article",
      publishedTime: project.date,
      modifiedTime: project.updatedAt,
      tags: project.tags,
      // unlike images, video URLs aren't resolved against metadataBase
      videos: media.type === "video" ? [{ url: absoluteUrl(media.src), width: media.width, height: media.height, type: videoType(media.src) }] : undefined,
    }),
    keywords: project.tags,
  };
}

/** Structured data: the project, its code and video, and where it sits on the site. */
function structuredData(project: Project) {
  const url = absoluteUrl(`/projects/${project.slug}`);
  const { media } = project;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["CreativeWork", "SoftwareSourceCode"],
        "@id": `${url}#project`,
        name: project.title,
        headline: project.title,
        description: project.summary,
        abstract: project.description.join(" "),
        url,
        image: absoluteUrl(coverOf(project)),
        thumbnailUrl: absoluteUrl(coverOf(project)),
        datePublished: project.date,
        ...(project.updatedAt && { dateModified: project.updatedAt }),
        mainEntityOfPage: url,
        isPartOf: { "@id": WEBSITE_ID },
        keywords: project.tags.join(", "),
        inLanguage: "en",
        author: { "@type": "Person", "@id": PERSON_ID, name: site.name, url: site.url },
        publisher: { "@id": PERSON_ID },
        ...(project.githubUrl && { codeRepository: project.githubUrl }),
        ...(project.demoUrl && { workExample: { "@type": "WebPage", url: absoluteUrl(project.demoUrl) } }),
        ...(media.type === "video" && {
          video: {
            "@type": "VideoObject",
            name: project.title,
            description: project.summary,
            thumbnailUrl: absoluteUrl(media.poster),
            contentUrl: absoluteUrl(media.src),
            uploadDate: project.date,
            encodingFormat: videoType(media.src),
            width: media.width,
            height: media.height,
          },
        }),
      },
      breadcrumbs([
        { name: "Projects", path: "/projects" },
        { name: project.title, path: `/projects/${project.slug}` },
      ]),
    ],
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();

  const all = await getProjects();
  const idx = all.findIndex((p) => p.slug === project.slug);
  const newer = idx > 0 ? all[idx - 1] : null;
  const older = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;

  return (
    <>
      <ReadingProgress />
      <JsonLd data={structuredData(project)} />
      <div className="page page--top project-page">
        <article className="project">
          <nav className="crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li>
                <Link href="/projects">Projects</Link>
              </li>
              <li aria-current="page">{project.title}</li>
            </ol>
          </nav>

          <header className="project__head">
            <p className="garden-head__eyebrow">
              made with AI · <time dateTime={project.date}>{formatDate(project.date)}</time>
            </p>
            <h1 className="project__title">{project.title}</h1>
            <p className="project__summary">{project.summary}</p>
            <div className="project__actions">
              <ProjectLinks project={project} />
              <ShareButton title={project.title} text={project.summary} />
            </div>
          </header>

          <ProjectFrame project={project} priority />

          <div className="project__body glass glass--strong">
            <div className="project__text">
              <ProjectStory project={project} />
            </div>
            <aside className="project__facts" aria-label="About this project">
              {project.tags.length > 0 && (
                <>
                  <h2 className="project__facts-title">Made with</h2>
                  <ul className="project__tags">
                    {project.tags.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </>
              )}
              <h2 className="project__facts-title">Published</h2>
              <p>
                <time dateTime={project.date}>{formatDate(project.date)}</time>
              </p>
            </aside>
          </div>

          <ProjectDownloads project={project} />

          {project.prompt && <PromptCard prompt={project.prompt} />}
        </article>

        {(newer || older) && (
          <nav className="pager" aria-label="More projects">
            {older ? (
              <Link href={`/projects/${older.slug}`} className="pager__item glass">
                <span className="pager__dir">Earlier project</span>
                <span className="pager__title">{older.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {newer && (
              <Link href={`/projects/${newer.slug}`} className="pager__item pager__item--next glass">
                <span className="pager__dir">Newer project</span>
                <span className="pager__title">{newer.title}</span>
              </Link>
            )}
          </nav>
        )}
      </div>
    </>
  );
}
