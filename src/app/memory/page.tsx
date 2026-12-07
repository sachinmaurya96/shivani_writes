import type { Metadata } from "next";
import { MemoryBooth } from "@/components/memory/MemoryBooth";
import { getMemories } from "@/lib/api";
import { site } from "@/lib/site";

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

export default async function MemoryPage() {
  const wall = await getMemories();
  return (
    <div className="page page--top memory">
      <header className="garden-head memory__head">
        <p className="garden-head__eyebrow">a little photo booth in the garden</p>
        <h1 className="garden-head__title">
          Create a <em>beautiful</em> memory
        </h1>
        <p className="garden-head__lede">
          Smile into the lens, let a print bloom in your hands, then write a few good words on it. Keep it, or pin it
          to the memory wall below.
        </p>
      </header>
      <MemoryBooth wall={wall} />
    </div>
  );
}
