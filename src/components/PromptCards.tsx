import { galleryCount, promptCover, stillOf } from "@/lib/gallery";
import type { PromptPost } from "@/lib/types";
import { PromptTile, type PromptCardData } from "./PromptTile";

export type { PromptCardData } from "./PromptTile";

export const promptCardOf = (post: PromptPost): PromptCardData => {
  const pictures = post.gallery.filter((item) => item.type === "image");
  const cover = promptCover(post);
  const previews = pictures.length ? pictures : cover ? [cover] : [];
  return {
    href: `/prompts/${post.slug}`,
    title: post.title,
    badge: galleryCount(post.gallery),
    images: previews.map((image) => ({ src: stillOf(image), alt: image.alt, position: `${image.focus.x}% ${image.focus.y}%`, width: image.width, height: image.height })),
  };
};

/** Pictures keep their own proportions, with just a title and a path to the prompt. */
export function PromptCards({ cards, level = 2, eagerFirst = false }: { cards: PromptCardData[]; level?: 2 | 3; eagerFirst?: boolean }) {
  return (
    <ul className="prompt-cards">
      {cards.map((c, i) => (
        <li key={c.href}>
          <PromptTile card={c} level={level} eager={eagerFirst && i === 0} />
        </li>
      ))}
    </ul>
  );
}
