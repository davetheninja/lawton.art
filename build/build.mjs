// Build the site: Markdown in content/ plus files in static/ become plain
// HTML in dist/.
//
//   node build/build.mjs [--out dist]
//
// content/about-lawton-art.md      -> dist/about-lawton-art/index.html
// content/artwork/index.md         -> dist/artwork/index.html
// content/artwork/aloof-red-fox.md -> dist/artwork/aloof-red-fox/index.html
// content/404.md                   -> dist/404.html
//
// A page can set `url:` in its front matter to live somewhere else, which
// the blog posts use to keep their old /year/month/category/slug/ addresses.

import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { render } from "./markdown.mjs";
import { renderPage, lists, isoDate } from "./layout.mjs";
import { setStaticDir } from "./images.mjs";
import { site } from "./site.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const outArg = process.argv.indexOf("--out");
const out = path.resolve(root, outArg > 0 ? process.argv[outArg + 1] : "dist");
const contentDir = path.join(root, "content");
const staticDir = path.join(root, "static");
setStaticDir(staticDir);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

function readPage(file) {
  const source = path.relative(root, file);
  const text = fs.readFileSync(file, "utf8");
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${source}: missing front matter`);
  const data = parseYaml(m[1]) || {};
  for (const key of ["title"]) if (!data[key]) throw new Error(`${source}: front matter needs "${key}"`);

  const rel = path.relative(contentDir, file).replace(/\.md$/, "").split(path.sep).join("/");
  let url = data.url;
  if (!url) {
    if (rel === "404") url = "/404.html";
    else if (rel === "index") url = "/";
    else url = "/" + rel.replace(/\/index$/, "") + "/";
  }
  const layout = data.layout || (rel === "404" ? "404" : "page");
  return { source, url, layout, data, markdown: m[2] };
}

function outputFile(url) {
  return path.join(out, url.endsWith("/") ? url + "index.html" : url);
}

function sitemap(pages) {
  const urls = pages
    .filter((p) => p.layout !== "404" && !p.data.noindex)
    .sort((a, b) => (a.url < b.url ? -1 : 1))
    .map((p) => `<url><loc>${site.url}${p.url}</loc><lastmod>${isoDate(p.data.modified)}</lastmod></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

const pages = walk(contentDir).filter((f) => f.endsWith(".md")).map(readPage);

const seen = new Map();
for (const p of pages) {
  if (seen.has(p.url)) throw new Error(`${p.source} and ${seen.get(p.url)} both build ${p.url}`);
  seen.set(p.url, p.source);
}

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(staticDir, out, { recursive: true });

for (const page of pages) {
  const env = { page, pages, lists };
  const html = renderPage(page, render(page.markdown, env));
  const file = outputFile(page.url);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
fs.writeFileSync(path.join(out, "sitemap.xml"), sitemap(pages));

console.log(`Built ${pages.length} pages into ${path.relative(root, out) || "."}/`);
