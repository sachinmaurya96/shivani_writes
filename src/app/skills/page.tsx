import type { Metadata } from "next";
import { ProjectCollection } from "@/components/ProjectCollection";
import { getProjects } from "@/lib/content";
import { collectionMetadata } from "@/lib/seo";

export const revalidate = 60;

const description =
  "Free Claude skills to download: ready-made skill files for Claude and Claude Code, each with a live demo, a guide to using it and example prompts.";

const withSkills = async () => (await getProjects()).filter((p) => (p.attachments ?? []).some((a) => a.id));

export async function generateMetadata(): Promise<Metadata> {
  return collectionMetadata({ title: "Free Claude Skills to Download", description, path: "/skills", projects: await withSkills() });
}

export default async function SkillsPage() {
  return (
    <ProjectCollection
      name="Claude skills"
      kind="skills"
      description={description}
      path="/skills"
      eyebrow="teach Claude something new"
      title={
        <>
          Free <em>Claude skills</em>
        </>
      }
      lede="Skill files I've made for Claude and Claude Code. Download one, add it to Claude, and it learns a new trick. Each comes with a live demo, a guide to using it and example prompts."
      projects={await withSkills()}
      empty="The first skills are on their way. Until then, take a look at the projects."
    />
  );
}
