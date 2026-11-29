// Responsive images. Content refers to an image by its original file, such as
// /images/2024/05/2019-RedFox-Main.jpg. The resized copies sit beside it as
// <name>-<width>w.webp, and these helpers find them and write the markup.

import fs from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";
import { esc } from "./html.mjs";

let staticDir = "static";
export function setStaticDir(dir) {
  staticDir = dir;
}

const cache = new Map();

export function dimensions(url) {
  return imageSize(fs.readFileSync(path.join(staticDir, url)));
}

// Look up an image by the URL of its original file.
export function image(url) {
  if (cache.has(url)) return cache.get(url);
  const file = path.join(staticDir, url);
  const dir = path.dirname(file);
  const base = path.basename(url).replace(/\.[^.]+$/, "");
  const pattern = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)w\\.webp$`);
  const variants = fs.existsSync(dir)
    ? fs.readdirSync(dir)
        .map((f) => f.match(pattern))
        .filter(Boolean)
        .map((m) => ({ width: Number(m[1]), url: path.posix.join(path.posix.dirname(url), m[0]) }))
        .sort((a, b) => a.width - b.width)
    : [];
  if (!variants.length && !fs.existsSync(file)) {
    throw new Error(`Image not found: ${url}`);
  }

  let result;
  if (variants.length) {
    const largest = variants[variants.length - 1];
    const size = dimensions(fs.existsSync(file) ? url : largest.url);
    // The page loads the largest copy no wider than 960px; srcset lets the
    // browser pick a bigger one on wide, dense screens.
    const src = [...variants].reverse().find((v) => v.width <= 960) || variants[0];
    result = {
      original: url,
      src: src.url,
      largest: largest.url,
      srcset: variants.map((v) => `${v.url} ${v.width}w`).join(", "),
      width: size.width,
      height: size.height,
    };
  } else {
    const size = dimensions(url);
    result = { original: url, src: url, largest: url, srcset: null, width: size.width, height: size.height };
  }
  cache.set(url, result);
  return result;
}

export const SIZES = {
  full: "(min-width: 75rem) 72rem, 100vw",
  gallery: "(min-width: 60rem) 24rem, (min-width: 36rem) 50vw, 100vw",
  small: "18rem",
  grid: "(min-width: 75rem) 14rem, (min-width: 40rem) 30vw, 45vw",
  card: "(min-width: 40rem) 20rem, 100vw",
};

// <img>, attributes in alphabetical order.
export function img(url, { alt = "", sizes = SIZES.full, eager = false } = {}) {
  const i = image(url);
  const attrs = [
    ["alt", alt],
    ["decoding", "async"],
    eager ? ["fetchpriority", "high"] : null,
    ["height", i.height],
    eager ? null : ["loading", "lazy"],
    i.srcset ? ["sizes", sizes] : null,
    ["src", i.src],
    i.srcset ? ["srcset", i.srcset] : null,
    ["width", i.width],
  ].filter(Boolean);
  return `<img ${attrs.map(([k, v]) => `${k}="${esc(String(v))}"`).join(" ")}/>`;
}

// A figure whose image opens the full-size original in the lightbox.
export function figure(url, { alt = "", sizes, eager = false, className = "", caption = "" } = {}) {
  const i = image(url);
  const cls = className ? ` class="${esc(className)}"` : "";
  const cap = caption ? `<figcaption>${caption}</figcaption>` : "";
  return `<figure${cls}><a data-lightbox="${esc(i.largest)}" href="${esc(i.original)}">${img(url, { alt, sizes, eager })}</a>${cap}</figure>`;
}

// A YouTube link with a thumbnail; site.js swaps in the player on click.
export function youtube({ id, title, image: thumb }) {
  const thumbUrl = thumb || `/images/yt/${id}.jpg`;
  return (
    `<figure class="video"><a class="yt" data-yt="${esc(id)}" href="https://www.youtube.com/watch?v=${esc(id)}">` +
    img(thumbUrl, { alt: "" }) +
    `<span aria-hidden="true" class="yt-play"></span><span class="visually-hidden">Play video: </span>` +
    `<span class="yt-title">${esc(title)}</span></a></figure>`
  );
}
