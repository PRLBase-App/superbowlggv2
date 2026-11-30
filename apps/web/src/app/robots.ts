import type { MetadataRoute } from "next";
import { brand } from "@sbgg/core";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        // Search and AI answer engines that cite and link sources.
        userAgent: ["Bingbot", "Googlebot", "DuckDuckBot", "Applebot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "YandexBot"],
        allow: "/",
        disallow: ["/api/", "/admin/", "/auth/", "/wallet", "/settings", "/notifications", "/referrals", "/go/"],
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/", "/auth/", "/wallet", "/settings", "/notifications", "/referrals", "/go/"],
      },
    ],
    sitemap: `https://${brand.domain}/sitemap.xml`,
  };
}
