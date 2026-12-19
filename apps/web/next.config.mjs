import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPlugin } from "@prisma/nextjs-monorepo-workaround-plugin";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: repoRoot,
  serverExternalPackages: ["undici"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "media.api-sports.io", port: "", pathname: "/american-football/players/*.png", search: "" },
      { protocol: "https", hostname: "a.espncdn.com" },
      { protocol: "https", hostname: "static.www.nfl.com" },
      { protocol: "https", hostname: "raw.githubusercontent.com" },
      { protocol: "https", hostname: "github.com" },
      { protocol: "https", hostname: "r2.thesportsdb.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
  transpilePackages: ["@sbgg/core", "@sbgg/db", "@sbgg/sports", "@sbgg/odds", "@sbgg/gamification", "@sbgg/affiliate", "@sbgg/seo", "@sbgg/auth"],
  poweredByHeader: false,
  webpack(config, { isServer }) {
    // Solana's buffer-layout dependency otherwise bundles bigint-buffer's native
    // bindings() loader into Next's SSR chunks, where the .node file cannot be found.
    // Its official browser build is the same pure-JS implementation on every layer.
    config.resolve.alias = { ...config.resolve.alias, "bigint-buffer$": "bigint-buffer/dist/browser.js" };
    if (isServer) config.plugins.push(new PrismaPlugin());
    return config;
  },
  async headers() {
    const baseHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    ];
    return [
      {
        source: "/:path((?!embed(?:/|$)).*)",
        headers: [
          ...baseHeaders,
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/embed",
        headers: [
          ...baseHeaders,
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
        ],
      },
      {
        source: "/embed/:path*",
        headers: [
          ...baseHeaders,
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
        ],
      },
    ];
  },
};

export default nextConfig;
