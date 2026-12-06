import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    // Add your CMS / CDN hosts here when the backend is connected.
    remotePatterns: [],
  },
};

export default nextConfig;
