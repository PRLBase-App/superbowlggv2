import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ArticleContent } from "../apps/web/src/components/article-content";
import { editorialSeedArticles } from "../packages/db/prisma/blog-seed";

// Offline component preview, never a production mock/route or DB seed.
Object.assign(globalThis, { React });
const article = editorialSeedArticles.find((item) =>
  item.slug === "2026-nfl-bye-week-schedule-team-calendar-guide");
if (!article) throw new Error("Missing local cycle draft");
const css = readdirSync(resolve(".next/static/css")).filter((name) => name.endsWith(".css"));
const content = renderToStaticMarkup(React.createElement("main", {
  className: "mx-auto max-w-4xl px-4 py-8",
}, [
  React.createElement("p", { key: "notice", className: "mb-4 text-sm" },
    "Unpublished local preview — production ArticleContent renderer; no database connected."),
  React.createElement("h1", { key: "title", className: "mb-6 font-display text-3xl font-bold" }, article.title),
  React.createElement(ArticleContent, { key: "body", body: article.body }),
]));
const html = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<meta name="robots" content="noindex,nofollow"><base href="http://127.0.0.1:3801/">' +
  css.map((name) => '<link rel="stylesheet" href="/_next/static/css/' + name + '">').join("") +
  "</head><body>" + content + "</body></html>";
writeFileSync(resolve("../../docs/seo/cycles/2026-09-26-article-preview.html"), html);
console.log("Rendered unpublished draft with the production Markdown component and built styles.");
