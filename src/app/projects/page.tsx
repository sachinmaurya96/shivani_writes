import type { Metadata } from "next";
import { ProjectCollection } from "@/components/ProjectCollection";
import { getProjects } from "@/lib/content";
import { collectionMetadata } from "@/lib/seo";

export const revalidate = 60;

const description =
  "AI projects with live demos: living scenes, playful tools and interactive experiments, each with its code, the AI prompt that made it and often a free Claude skill.";

export async function generateMetadata(): Promise<Metadata> {
  return collectionMetadata({ title: "AI Projects with Live Demos", description, path: "/projects", projects: await getProjects() });
}

export default async function ProjectsPage() {
  return (
    <ProjectCollection
      name="Projects"
      description={description}
      path="/projects"
      eyebrow="everything I've made, in the order it bloomed"
      title={
        <>
          All my <em>projects</em>
        </>
      }
      lede="AI projects with live demos: living scenes, playful tools and tiny experiments. Each comes with the prompt that built it, and many with a Claude skill to download. The newest blossoms are at the top."
      projects={await getProjects()}
      empty="The first projects are on their way."
    />
  );
}
