import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { RelaxRoom } from "@/components/relax/RelaxRoom";
import { absoluteUrl } from "@/lib/format";
import { relaxTracks } from "@/lib/relax";
import { breadcrumbs, pageMetadata, WEBSITE_ID } from "@/lib/seo";
import { relaxPlaylist } from "@/lib/tracks";

// refreshed the moment a track changes in the dashboard; hourly as a safety net
export const revalidate = 60;

const title = "Give me relaxation";
const description =
  "Lie back under the stars with soft piano and night sounds made live in your browser, playing on a record where the meadow breathes and stars fall.";
const image = { url: "/images/relax/night-meadow.webp", width: 1254, height: 1254, alt: "A boy and his cat lying under a tree, watching a sky full of stars" };

export const metadata: Metadata = pageMetadata({ title, description, path: "/relax", image });

/** Your uploaded music first, then the built-in track and night sounds, minus any hidden in the dashboard (the built-ins play even if the database can't be reached). */
async function playlist() {
  try {
    return await relaxPlaylist();
  } catch (problem) {
    console.error("The uploaded tracks couldn't load.", problem instanceof Error ? problem.message : problem);
    return relaxTracks;
  }
}

export default async function RelaxPage() {
  const tracks = await playlist();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: title,
              description,
              url: absoluteUrl("/relax"),
              image: absoluteUrl(image.url),
              inLanguage: "en",
              isPartOf: { "@id": WEBSITE_ID },
            },
            breadcrumbs([{ name: title, path: "/relax" }]),
          ],
        }}
      />
      <RelaxRoom tracks={tracks} />
    </>
  );
}
