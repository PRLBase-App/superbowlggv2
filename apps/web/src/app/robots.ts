import type { MetadataRoute } from "next";
import { brand } from "@sbgg/core";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        // Search and AI answer engines that cite and link sources.
        userAgent: ["Bingbot", "Googlebot", "DuckDuckBot", "Applebot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot", "Claude-User", "Amzn-SearchBot"],
        allow: "/",
        disallow: ["/api/", "/admin/", "/auth/", "/wallet", "/settings", "/notifications", "/referrals", "/go/"],
      },
      {
        // Useful but heavy crawlers: allowed, slowed down (SemrushBot and YandexBot honour Crawl-delay).
        userAgent: ["SemrushBot", "YandexBot", "Epochal-Search", "ExaSearchBot", "KeenableBot", "meta-webindexer"],
        allow: "/",
        disallow: ["/api/", "/admin/", "/auth/", "/wallet", "/settings", "/notifications", "/referrals", "/go/", "/embed/"],
        crawlDelay: 5,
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
