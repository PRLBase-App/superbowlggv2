import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Read-only, bounded HTTP evidence. This is not an indexation or browser audit.
const [origin, output, ...paths] = process.argv.slice(2);
if (!origin || !output || paths.length === 0) {
  throw new Error("Usage: node scripts/seo-cycle-audit.mjs <origin> <output.json> <path>...");
}
const base = new URL(origin).origin;
const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(tag)?.[1] ?? null;
const clean = (s) => s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const rows = [];
// Limit concurrency to four requests, no authenticated or mutating endpoints.
for (let start = 0; start < paths.length; start += 4) {
  const batch = await Promise.all(paths.slice(start, start + 4).map(async (path) => {
    const url = new URL(path, base).href;
    const accessedAt = new Date().toISOString();
    try {
      const response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(20000),
        headers: { "User-Agent": "OwnedSiteSEO-Audit/2026-09-26" },
      });
      const body = await response.text();
      const metas = body.match(/<meta\b[^>]*>/gi) ?? [];
      const links = body.match(/<link\b[^>]*>/gi) ?? [];
      const schemas = [...body.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
      const schemaTypes = [];
      let invalidJsonLd = 0;
      const visit = (value) => {
        if (!value || typeof value !== "object") return;
        if (value["@type"]) schemaTypes.push(...[value["@type"]].flat());
        for (const item of Object.values(value)) {
          if (Array.isArray(item)) item.forEach(visit);
          else if (item && typeof item === "object") visit(item);
        }
      };
      for (const match of schemas) {
        try { visit(JSON.parse(match[1])); } catch { invalidJsonLd += 1; }
      }
      return {
        url, accessedAt, status: response.status,
        location: response.headers.get("location"),
        contentType: response.headers.get("content-type"),
        xRobotsTag: response.headers.get("x-robots-tag"),
        title: clean(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1] ?? ""),
        description: attr(metas.find((tag) => attr(tag, "name")?.toLowerCase() === "description") ?? "", "content"),
        robots: attr(metas.find((tag) => attr(tag, "name")?.toLowerCase() === "robots") ?? "", "content"),
        canonical: attr(links.find((tag) => attr(tag, "rel")?.toLowerCase() === "canonical") ?? "", "href"),
        h1s: [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => clean(m[1])),
        schemaTypes: [...new Set(schemaTypes)], invalidJsonLd,
        internalLinks: [...new Set([...body.matchAll(/<a\b[^>]*href=["']([^"']*)["']/gi)]
          .map((m) => m[1].replace(/&amp;/g, "&"))
          .filter((href) => href.startsWith("/") && !href.startsWith("//")))],
        ...(path === "/robots.txt" || path === "/llms.txt" ? { text: body } : {}),
        ...(path.startsWith("/sitemap") && path.endsWith(".xml") ? {
          sitemapKind: body.includes("<sitemapindex") ? "index" : "urlset",
          sitemapUrls: [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]),
          lastmods: [...body.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]),
        } : {}),
        sha256: createHash("sha256").update(body).digest("hex"),
      };
    } catch (error) { return { url, accessedAt, error: String(error) }; }
  }));
  rows.push(...batch);
}
writeFileSync(output, JSON.stringify({ cycleDate: "2026-09-26", auditDate: new Date().toISOString(), origin: base, method: "Unauthenticated GET, redirect manual, bounded static HTML sample; no rankings/indexation inference", rows }, null, 2) + "\n");
console.log(JSON.stringify(rows.map(({url,status,error,canonical,h1s,schemaTypes,invalidJsonLd})=>({url,status,error,canonical,h1s,schemaTypes,invalidJsonLd})),null,2));
