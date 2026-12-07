import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { RelaxRoom } from "@/components/relax/RelaxRoom";
import { absoluteUrl } from "@/lib/format";
import { relaxTracks } from "@/lib/relax";
import { site } from "@/lib/site";

const title = "Give me relaxation";
const description =
  "Lie back under the stars with soft piano and night sounds made live in your browser, playing on a record where the meadow breathes and stars fall.";
const image = { url: "/images/relax/night-meadow.webp", width: 1254, height: 1254, alt: "A boy and his cat lying under a tree, watching a sky full of stars" };

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/relax" },
  openGraph: { type: "website", url: "/relax", siteName: site.name, title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image.url] },
};

export default function RelaxPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description,
          url: absoluteUrl("/relax"),
          image: absoluteUrl(image.url),
          isPartOf: { "@type": "WebSite", name: site.name, url: site.url },
        }}
      />
      <RelaxRoom tracks={relaxTracks} />
    </>
  );
}
