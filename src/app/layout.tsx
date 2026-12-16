import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "@fontsource-variable/bodoni-moda/wght.css";
import "@fontsource-variable/bodoni-moda/wght-italic.css";
import "@fontsource-variable/figtree/wght.css";
import "@fontsource-variable/caveat/wght.css";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { GardenShell } from "@/components/GardenShell";
import { LiveUpdates } from "@/components/LiveUpdates";
import { Nav } from "@/components/Nav";
import { SeasonProvider } from "@/components/SeasonProvider";
import { SideDock } from "@/components/SideDock";
import { SEASON_SCRIPT, THEME_COLOR } from "@/lib/season";
import { getDefaultSeason } from "@/lib/site-season";
import { DEFAULT_SHARE_IMAGE } from "@/lib/seo";
import { site, socials } from "@/lib/site";

const twitterHandle = socials.find((s) => s.key === "x")?.handle;

// Each page sets its own canonical URL and preview cards (see src/lib/seo.ts); these are the fallbacks.
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  keywords: [...site.keywords, site.name],
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  category: "technology",
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: site.locale,
    title: site.title,
    description: site.description,
    images: [DEFAULT_SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: site.title,
    description: site.description,
    images: [DEFAULT_SHARE_IMAGE.url],
    ...(twitterHandle && { creator: twitterHandle, site: twitterHandle }),
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  formatDetection: { telephone: false, email: false, address: false },
  // proves the site is yours to Google Search Console and Bing Webmaster Tools (optional, see .env.example)
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    ...(process.env.BING_SITE_VERIFICATION && { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } }),
  },
};

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: THEME_COLOR[await getDefaultSeason()], colorScheme: "light" };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const defaultSeason = await getDefaultSeason();
  return (
    <html lang="en" data-season={defaultSeason} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SEASON_SCRIPT }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SeasonProvider defaultSeason={defaultSeason}>
          <GardenShell />
          <Nav />
          <main id="main">{children}</main>
          <Footer />
          <SideDock />
          <LiveUpdates />
        </SeasonProvider>
        <Script id="google-tag-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>
        <Script
          src="https://www.googletagmanager.com/gtm.js?id=GTM-NSBKKJMD"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
