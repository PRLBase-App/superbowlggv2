#!/usr/bin/env node
// One-off: submit every URL from the live sitemaps to IndexNow (Bing, Yandex, Seznam, Naver …).
// Usage: INDEXNOW_KEY=… node scripts/indexnow-submit-sitemaps.mjs [https://superbowl.gg]
const base = process.argv[2] ?? "https://superbowl.gg";
const key = process.env.INDEXNOW_KEY;
if (!key) { console.error("INDEXNOW_KEY is required"); process.exit(1); }
const host = new URL(base).host;
const index = await (await fetch(`${base}/sitemap.xml`)).text();
const sitemaps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const urls = [];
for (const sitemap of sitemaps) {
  const xml = await (await fetch(sitemap)).text();
  urls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
}
for (let i = 0; i < urls.length; i += 10_000) {
  const batch = urls.slice(i, i + 10_000);
  const response = await fetch((process.env.INDEXNOW_ENDPOINT ?? "https://api.indexnow.org/indexnow"), {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, keyLocation: `${base}/indexnow-key.txt`, urlList: batch }),
  });
  console.log(`batch ${i / 10_000 + 1}: ${batch.length} URLs → HTTP ${response.status}`);
}
