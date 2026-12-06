import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bodoni-moda/wght.css";
import "@fontsource-variable/bodoni-moda/wght-italic.css";
import "@fontsource-variable/figtree/wght.css";
import "@fontsource-variable/caveat/wght.css";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { GardenShell } from "@/components/GardenShell";
import { Nav } from "@/components/Nav";
import { SeasonProvider } from "@/components/SeasonProvider";
import { SideDock } from "@/components/SideDock";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}, writer`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: {
    title: site.name,
    description: site.description,
    type: "website",
    images: [site.portrait],
  },
  twitter: { card: "summary_large_image", creator: "@shivani_writes1" },
};

export const viewport: Viewport = {
  themeColor: "#eac4cf",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-season="sakura" suppressHydrationWarning>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SeasonProvider>
          <GardenShell />
          <Nav />
          <main id="main">{children}</main>
          <Footer />
          <SideDock />
        </SeasonProvider>
      </body>
    </html>
  );
}
