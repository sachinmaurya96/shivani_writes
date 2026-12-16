import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { PromptCards, promptCardOf } from "@/components/PromptCards";
import { BlossomIcon } from "@/components/Icons";
import { absoluteUrl } from "@/lib/format";
import { promptCover, stillOf } from "@/lib/gallery";
import { getPrompts } from "@/lib/prompt-store";
import { breadcrumbs, DEFAULT_SHARE_IMAGE, pageMetadata, PERSON_ID, WEBSITE_ID } from "@/lib/seo";
import { site } from "@/lib/site";

export const revalidate = 60;

const title = "AI Image Prompts to Copy";
const description =
  "Explore a gallery of AI images and get the exact prompt behind each one. Find inspiration, copy the prompt and make it your own.";

export async function generateMetadata(): Promise<Metadata> {
  const posts = await getPrompts();
  const [newest] = posts;
  const cover = newest ? newest.gallery.find((item) => item.type === "image") ?? promptCover(newest) : undefined;
  return pageMetadata({
    title,
    socialTitle: `${title} · ${site.name}`,
    description,
    path: "/prompts",
    image: cover ? { url: stillOf(cover), width: cover.width, height: cover.height, alt: cover.alt } : DEFAULT_SHARE_IMAGE,
  });
}

export default async function PromptsPage() {
  const posts = await getPrompts();
  const listed = posts.map((p) => ({ name: p.title, url: absoluteUrl(`/prompts/${p.slug}`) }));

  return (
    <div className="page page--top projects-page prompts-page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: `AI image prompts · ${site.name}`,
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
        <p className="garden-head__eyebrow">a little inspiration from the garden</p>
        <h1 className="garden-head__title">
          A gallery of <em>image prompts</em>
        </h1>
        <p className="garden-head__lede">
          Pick an image. Get the prompt. Make it your own.
        </p>
      </header>

      {posts.length > 0 && (
        <section className="prompt-section" aria-label="Image prompt gallery">
          <PromptCards cards={posts.map(promptCardOf)} eagerFirst />
        </section>
      )}

      {!posts.length && (
        <div className="prompt-empty glass">
          <BlossomIcon size={30} />
          <p>The first image prompts are on their way.</p>
          <Link href="/skills" className="text-link">Explore the skills</Link>
        </div>
      )}
    </div>
  );
}
