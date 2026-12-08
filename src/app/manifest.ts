import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/** How the site appears when it's added to a phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} · Projects made with AI`,
    short_name: site.name,
    description: site.description,
    start_url: "/",
    display: "standalone",
    background_color: "#fbeff3",
    theme_color: "#eac4cf",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
