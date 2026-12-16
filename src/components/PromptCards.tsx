import Image from "next/image";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { galleryCount, promptCover, stillOf } from "@/lib/gallery";
import type { Project, PromptPost } from "@/lib/types";

/** One card: a prompt post, or a project that shares its prompt. */
export interface PromptCardData {
  href: string;
  title: string;
  text: string;
  date: string;
  badge: string;
  tags: string[];
  cover: { src: string; alt: string; position: string } | null;
}

export const promptCardOf = (post: PromptPost): PromptCardData => {
  const cover = promptCover(post);
  return {
    href: `/prompts/${post.slug}`,
    title: post.title,
    text: post.subtitle,
    date: post.date,
    badge: galleryCount(post.gallery),
    tags: post.tags,
    cover: cover ? { src: stillOf(cover), alt: cover.alt, position: `${cover.focus.x}% ${cover.focus.y}%` } : null,
  };
};

export const projectPromptCardOf = (project: Project): PromptCardData => ({
  href: `/projects/${project.slug}#prompt`,
  title: project.title,
  text: project.summary,
  date: project.date,
  badge: project.demoUrl ? "prompt + live demo" : "prompt + project",
  tags: project.tags,
  cover: { src: project.media.type === "video" ? project.media.poster : project.media.src, alt: project.media.alt, position: "50% 50%" },
});

/** A grid of prompt cards, each opening its page. `level` is the cards' heading level within the page. */
export function PromptCards({ cards, level = 2 }: { cards: PromptCardData[]; level?: 2 | 3 }) {
  const Heading = level === 3 ? "h3" : "h2";
  return (
    <ul className="prompt-cards">
      {cards.map((c) => (
        <li key={c.href}>
          <Link href={c.href} className="prompt-tile glass">
            <span className="prompt-tile__cover">
              {c.cover && <Image src={c.cover.src} alt={c.cover.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1040px) 50vw, 340px" style={{ objectPosition: c.cover.position }} />}
              <span className="prompt-tile__badge">{c.badge}</span>
            </span>
            <span className="prompt-tile__body">
              <time className="prompt-tile__date" dateTime={c.date}>
                {formatDate(c.date)}
              </time>
              <Heading className="prompt-tile__title">{c.title}</Heading>
              <span className="prompt-tile__text">{c.text}</span>
              {c.tags.length > 0 && <span className="prompt-tile__tags">{c.tags.slice(0, 3).join(" · ")}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
