import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["mono.arcnek.com", "localhost"],
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3"],
  experimental: {
    proxyClientMaxBodySize: "20mb",
  },
  async rewrites() {
    return [
      { source: "/slides", destination: "/slides/index.html" },
      { source: "/slides/", destination: "/slides/index.html" },
    ];
  },
};

export default nextConfig;
