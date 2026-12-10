import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { MemoryBooth } from "@/components/memory/MemoryBooth";
import { absoluteUrl } from "@/lib/format";
import { getWall } from "@/lib/memory-store";
import { breadcrumbs, pageMetadata, WEBSITE_ID } from "@/lib/seo";
import type { WallPage } from "@/lib/types";

// the wall also refreshes the moment a print is approved or removed in the dashboard
export const revalidate = 60;

const description = "A little photo booth in the garden: take a photo, frame it in sakura, wisteria, maple or snow, write a few good words, then keep it or pin it to the memory wall.";

const title = "Create a beautiful memory";
const image = { url: "/projects/memory-booth.webp", width: 1600, height: 1000, alt: "A pink instant camera beside a board with a flower-framed print" };

export const metadata: Metadata = pageMetadata({ title, description, path: "/memory", image });

/** The newest approved prints, or null if the wall can't be reached (the page says so, and the booth still works). */
async function firstPage(): Promise<WallPage | null> {
  try {
    return await getWall();
  } catch (problem) {
    console.error("The memory wall couldn't load.", problem instanceof Error ? problem.message : problem);
    return null;
  }
}

export default async function MemoryPage() {
  const wall = await firstPage();
  return (
    <div className="page page--top memory">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: title,
              description,
              url: absoluteUrl("/memory"),
              image: absoluteUrl(image.url),
              inLanguage: "en",
              isPartOf: { "@id": WEBSITE_ID },
            },
            breadcrumbs([{ name: title, path: "/memory" }]),
          ],
        }}
      />
      <header className="garden-head memory__head">
        <p className="garden-head__eyebrow">a little photo booth in the garden</p>
        <h1 className="garden-head__title">
          Create a <em>beautiful</em> memory
        </h1>
        <p className="garden-head__lede">
          Smile into the lens, let a print bloom in your hands, then write a few good words on it. Keep it, or send it
          to the memory wall below.
        </p>
      </header>
      <MemoryBooth wall={wall} />
    </div>
  );
}
