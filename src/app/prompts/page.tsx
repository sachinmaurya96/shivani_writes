import type { Metadata } from "next";
import { ProjectCollection } from "@/components/ProjectCollection";
import { getProjects } from "@/lib/content";
import { collectionMetadata } from "@/lib/seo";

export const revalidate = 60;

const description =
  "AI prompts that built real projects: copy the exact prompt behind each live demo, from three.js scenes to playful web tools, and make your own with AI.";

const withPrompts = async () => (await getProjects()).filter((p) => p.prompt);

export async function generateMetadata(): Promise<Metadata> {
  return collectionMetadata({ title: "AI Prompts Behind Real Projects", description, path: "/prompts", projects: await withPrompts() });
}

export default async function PromptsPage() {
  return (
    <ProjectCollection
      name="AI prompts"
      description={description}
      path="/prompts"
      eyebrow="the words behind the work"
      title={
        <>
          <em>AI prompts</em> that built real things
        </>
      }
      lede="Every project here started as a prompt. Open one to see the live demo, then copy the exact prompt that made it and build your own."
      projects={await withPrompts()}
      empty="The first prompts are on their way."
    />
  );
}
