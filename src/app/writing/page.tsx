import type { Metadata } from "next";
import { WritingExplorer } from "@/components/WritingExplorer";
import { getPosts } from "@/lib/api";

export const metadata: Metadata = {
  title: "Writing",
  description: "Essays, letters and threads by Shivani Maurya, from Substack, Medium, X and LinkedIn.",
};

export default async function WritingPage() {
  const posts = await getPosts();
  return (
    <div className="page page--top writing">
      <header className="garden-head">
        <p className="garden-head__eyebrow">every piece, in the order it bloomed</p>
        <h1 className="garden-head__title">
          All my <em>writing</em>
        </h1>
        <p className="garden-head__lede">
          Essays, letters and threads from every corner of the internet, gathered onto one branch. The newest blossoms
          are at the top.
        </p>
      </header>
      <WritingExplorer posts={posts} />
    </div>
  );
}
