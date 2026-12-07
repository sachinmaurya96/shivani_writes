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

// Each page sets its own canonical URL; one here would mark every page as a copy of the home page.
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} · Projects made with AI`, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  keywords: [...site.keywords, site.name],
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_IN",
    title: `${site.name} · Projects made with AI`,
    description: site.description,
    images: [{ url: site.portrait, width: 1254, height: 1254, alt: `Portrait of ${site.name}` }],
  },
  twitter: { card: "summary_large_image", title: site.name, description: site.description, images: [site.portrait] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-video-preview": -1 } },
  formatDetection: { telephone: false, email: false, address: false },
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
