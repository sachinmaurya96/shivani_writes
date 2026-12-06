import type { Metadata } from "next";
import { MemoryBooth } from "@/components/memory/MemoryBooth";
import { getMemories } from "@/lib/api";

export const metadata: Metadata = {
  title: "Create a beautiful memory",
  description: "A little photo booth in the garden: take a photo, frame it in flowers, write a few good words and keep it.",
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
