import type { Metadata } from "next";
import { MemoryBooth } from "@/components/memory/MemoryBooth";
import { getWall } from "@/lib/memory-store";
import { site } from "@/lib/site";
import type { WallPage } from "@/lib/types";

// the wall also refreshes the moment a print is approved or removed in the dashboard
export const revalidate = 300;

const description = "A little photo booth in the garden: take a photo, frame it in flowers, write a few good words and keep it.";

export const metadata: Metadata = {
  title: "Create a beautiful memory",
  description,
  alternates: { canonical: "/memory" },
  openGraph: {
    type: "website",
    url: "/memory",
    siteName: site.name,
    title: "Create a beautiful memory",
    description,
    images: [{ url: "/projects/memory-booth.webp", width: 1600, height: 1000, alt: "A pink instant camera beside a board with a flower-framed print" }],
  },
  twitter: { card: "summary_large_image", title: "Create a beautiful memory", description, images: ["/projects/memory-booth.webp"] },
};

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
