import type { NextConfig } from "next";

// pictures uploaded from the dashboard live in this Cloudinary account (memory photos are signed and shown without next/image)
const cloud = process.env.CLOUDINARY_CLOUD_NAME;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: cloud ? [{ protocol: "https", hostname: "res.cloudinary.com", pathname: `/${cloud}/image/upload/**` }] : [],
  },
  // the old Vercel address sends everyone (and search engines) to the real one, so there's only ever one copy of each page
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "shivani-writes.vercel.app" }],
        destination: "https://shivani-writes.browserailab.com/:path*",
        permanent: true,
      },
    ];
  },
  // the dashboard and the API are never for search engines, whatever links to them
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/dashboard/:path*", headers: noindex },
      { source: "/dashboard", headers: noindex },
      { source: "/api/:path*", headers: noindex },
    ];
  },
};

export default nextConfig;
